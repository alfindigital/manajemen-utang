import {test,expect} from 'vitest'
import {newBook,newProfile} from '../src/domain/model'
import {available,saveAccount,shareOf} from '../src/domain/accounts'
import {sendTransfer,receiveTransfer,reverseTransfer} from '../src/domain/transfers'
import {recordCash} from '../src/domain/settlement'
import {observe,reconcile,matchEvidence} from '../src/domain/reconciliation'
import {validateBook} from '../src/storage/schema'

const today='2027-01-14'
function prep(){
  const book=newBook('personal','Asia/Jakarta')
  const account=(label:string,balance:number)=>saveAccount(book,{label,balance,shares:[{profileId:'personal',amount:balance}]})
  const from=account('A',2_000_000),to=account('B',100_000)
  const tx={fromId:from.id,toId:to.id,sentOn:today,amount:400000}
  return {book,tx,from,to}
}
test('K11 hanya satu penerimaan dan koreksi utuh',()=>{
  const {book,tx}=prep()
  const t=sendTransfer(book,tx,today)
  expect(available(book)).toBe(1700000)
  expect(book.accounts[1].balance).toBe(100000)
  const m=receiveTransfer(book,t.id,today,today)
  expect(receiveTransfer(book,t.id,today,today).id).toBe(m.id)
  expect(available(validateBook(book))).toBe(2100000)
  expect(book.accounts.map(a=>shareOf(a,'personal'))).toEqual([1600000,500000])
  expect(book.movements).toHaveLength(2)
  reverseTransfer(book,t.id,'Catatan keliru',today)
  expect(validateBook(book).accounts.map(a=>a.balance)).toEqual([2000000,100000])
  expect(()=>receiveTransfer(book,t.id,today,today)).toThrow()
})
test('K19 penerimaan yang sudah tercakup saldo tidak mengubah kas kedua kali',()=>{
  const {book,tx}=prep()
  const t=sendTransfer(book,tx,today)
  const o=observe(book,tx.toId,500000)!
  const link={kind:'transfer' as const,target:t.id,evidenceId:'P1',amount:400000,happenedOn:today}
  const input={observationId:o.id,reason:'Sudah diterima',link,shares:[{profileId:'personal' as const,amount:500000}]}
  expect(()=>reconcile(book,{...input,link:{...link,amount:1}},today)).toThrow()
  reconcile(book,input,today)
  expect(book.accounts[1].balance).toBe(500000)
  const receipt=receiveTransfer(book,t.id,today,today)
  expect(receipt.balanceEffect).toBe('covered')
  expect(available(validateBook(book))).toBe(2100000)
  expect(book.movements).toHaveLength(2)
  reverseTransfer(book,t.id,'Batalkan kiriman yang dikonfirmasi lewat perubahan saldo',today)
  expect(validateBook(book).accounts.map(a=>a.balance)).toEqual([2000000,100000])
})
test.each([100000,500000])('K19 pembatalan setelah tautan tanpa perubahan mempertahankan saldo B %i',balance=>{
  const {book,tx,to}=prep()
  to.balance=to.shares[0].amount=balance
  const t=sendTransfer(book,tx,today)
  matchEvidence(book,{accountId:to.id,reason:'Saldo sudah termasuk penerimaan',
    link:{kind:'transfer',target:t.id,evidenceId:'terima',amount:tx.amount,happenedOn:today}},today)
  const version=book.accounts[1].stateVersion
  reverseTransfer(book,t.id,'Kiriman salah dicatat',today)
  const saved=validateBook(book)
  expect(saved.accounts.map(a=>a.balance)).toEqual([2000000,balance])
  expect(saved.accounts.map(a=>shareOf(a,'personal'))).toEqual([2000000,balance])
  expect(saved.accounts[1].stateVersion).toBe(version)
  expect(saved.movements.filter(m=>m.reversesId)).toHaveLength(2)
  expect(()=>reverseTransfer(saved,t.id,'Duplikat',today)).toThrow('DUPLICATE_CONFLICT')
})
test('tolak lintas profil, nominal negatif, dan pembalikan yang tidak cukup',()=>{
  const {book,tx}=prep()
  book.profiles.push(newProfile('business'))
  book.activeProfileId='business'
  expect(()=>sendTransfer(book,tx,today)).toThrow()
  book.activeProfileId='personal'
  expect(()=>sendTransfer(book,{...tx,amount:-1},today)).toThrow()
  const t=sendTransfer(book,{...tx,receivedOn:today},today)
  recordCash(book,{label:'Beli',kind:'out',accountId:tx.toId,amount:300000,happenedOn:today},today)
  const before=structuredClone(book)
  expect(()=>reverseTransfer(book,t.id,'Salah',today)).toThrow('INSUFFICIENT_FUNDS')
  expect(book).toEqual(before)
})
