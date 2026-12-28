import {test,expect} from 'vitest'
import {newBook} from '../src/domain/model'
import {available,saveAccount} from '../src/domain/accounts'
import {saveAgreement,remaining} from '../src/domain/bills'
import {settle,recordCash} from '../src/domain/settlement'
import {correctMovement} from '../src/domain/corrections'
import {validateBook} from '../src/storage/schema'
const date='2027-01-13'
function setup(balance:number){
  const book=newBook('business','Asia/Jakarta')
  const a=saveAccount(book,{label:'B',balance,shares:[{profileId:'business',amount:balance}]})
  return {book,a}
}
test('K10 koreksi ke Rp450.000 mempertahankan jejak awal dan mengembalikan selisih',()=>{
  const {book,a}=setup(1_000_000)
  saveAgreement(book,{party:'C',direction:'payable',label:'Mesin',bills:[{amount:900000,dueOn:date,impact:'normal',openingPaid:0}]})
  const pay={accountId:a.id,happenedOn:date,amount:500000,target:book.bills[0].id}
  const original=settle(book,pay,date)
  const input={id:original.id,reason:'Salah ketik',replacement:{...pay,amount:450000}}
  correctMovement(book,input,date)
  expect(available(book)).toBe(550000)
  expect(remaining(book.bills[0],book.movements)).toBe(450000)
  expect(book.movements[0]).toEqual(original)
  expect(validateBook(book).movements).toHaveLength(3)
  expect(()=>correctMovement(book,input,date)).toThrow('DUPLICATE_CONFLICT')
  const corrupt=structuredClone(book)
  corrupt.movements[1].reversesId=corrupt.movements[2].id
  expect(()=>validateBook(corrupt)).toThrow()
})
test('cek saldo akhir dan tolak pembatalan uang yang sudah terpakai',()=>{
  const {book,a}=setup(0)
  const pay={label:'Tunai',accountId:a.id,happenedOn:date,amount:500000}
  const income=recordCash(book,{...pay,kind:'in'},date)
  recordCash(book,{...pay,kind:'out',amount:480000},date)
  const input={id:income.id,reason:'Koreksi'}
  const snapshot=structuredClone(book)
  expect(()=>correctMovement(book,input,date)).toThrow('INSUFFICIENT_FUNDS')
  expect(book).toEqual(snapshot)
  correctMovement(book,{...input,replacement:{...pay,amount:490000}},date)
  expect(available(book)).toBe(10000)
  expect(validateBook(book).movements).toHaveLength(4)
})
