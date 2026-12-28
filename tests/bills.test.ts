import {settle} from '../src/domain/settlement'
import {matchEvidence} from '../src/domain/reconciliation'
import {correctMovement} from '../src/domain/corrections'
import {test,expect} from 'vitest'
import {newBook,newProfile} from '../src/domain/model'
import {saveAccount} from '../src/domain/accounts'
import {remaining,saveAgreement,reviseBill} from '../src/domain/bills'
import {validateBook} from '../src/storage/schema'

const spec={dueOn:'2027-01-14',amount:900_000,openingPaid:500_000,impact:'normal' as const}
const official={principal:800000,interest:75000,fees:25000}
const initial={party:'Toko A',label:'Alat',direction:'payable' as const,bills:[spec]}
test('K09 rincian dan pembayaran lama tidak mendebit kas',()=>{
  const book=newBook('personal','Asia/Jakarta')
  saveAgreement(book,initial)
  const bill=book.bills[0]
  expect(remaining(bill,[])).toBe(400000)
  reviseBill(book,bill.id,{...spec,parts:official},'Rincian dari tagihan')
  expect(book.bills[0].amount).toBe(900000)
  expect(()=>reviseBill(book,bill.id,{...spec,parts:{...official,fees:25001}},'Salah')).toThrow('PARTS_MISMATCH')
  expect(()=>reviseBill(book,bill.id,{...spec,amount:499999},'Salah')).toThrow('OVERPAYMENT')
  expect(remaining(validateBook(book).bills[0],[])).toBe(400000)
  expect(book.accounts).toHaveLength(0)
})
test('satu cicilan tidak sah menolak seluruh daftar, termasuk sumber dari profil lain',()=>{
  const book=newBook('business','Asia/Jakarta')
  const account=saveAccount(book,{label:'Lain',balance:0,shares:[{profileId:'business',amount:0}]})
  book.profiles.push(newProfile('personal'))
  book.activeProfileId='personal'
  expect(()=>saveAgreement(book,{...initial,bills:[spec,{...spec,sourceId:account.id}]})).toThrow('SOURCE_MISMATCH')
  expect(book.bills).toHaveLength(0)
  expect(book.parties).toHaveLength(0)
  saveAgreement(book,{...initial,direction:'receivable',bills:[spec,{...spec,parts:{principal:120000}}]})
  expect(book.bills).toHaveLength(2)
  expect(book.accounts[0].balance).toBe(0)
  book.bills[0].profileId='business'
  expect(()=>validateBook(book)).toThrow()
})

test('koreksi pembayaran awal memakai alasan, menjaga bukti dan tidak memindahkan kas',()=>{
  const book=newBook('personal','Asia/Jakarta')
  const a=saveAccount(book,{label:'Tunai',balance:600000,shares:[{profileId:'personal',amount:600000}]})
  saveAgreement(book,initial)
  const id=book.bills[0].id
  expect(()=>reviseBill(book,id,{...spec,openingPaid:300000},'')).toThrow('INCOMPLETE')
  reviseBill(book,id,{...spec,openingPaid:300000},'Salah ketik')
  expect(remaining(book.bills[0],book.movements)).toBe(600000)
  expect(book.accounts[0].balance).toBe(600000)
  expect(book.movements).toHaveLength(0)
  matchEvidence(book,{accountId:a.id,reason:'Bukti awal',link:{kind:'opening',amount:200000,evidenceId:'A',target:id,happenedOn:spec.dueOn}},spec.dueOn)
  expect(()=>reviseBill(book,id,{...spec,openingPaid:199999},'Ubah')).toThrow('OVERPAYMENT')
  expect(()=>reviseBill(book,id,{...spec,openingPaid:0},'Batal',true)).toThrow()
  expect(validateBook(book).bills[0].openingPaid).toBe(300000)
})
test('tagihan bisa dibatalkan setelah pembayaran dibalik penuh, riwayat tetap utuh',()=>{
  const book=newBook('personal','Asia/Jakarta')
  const a=saveAccount(book,{label:'Bank',balance:500000,shares:[{profileId:'personal',amount:500000}]})
  const empty={...spec,openingPaid:0}
  saveAgreement(book,{...initial,bills:[empty]})
  const id=book.bills[0].id
  const m=settle(book,{accountId:a.id,target:id,amount:200000,happenedOn:spec.dueOn},spec.dueOn)
  expect(()=>reviseBill(book,id,empty,'Batal',true)).toThrow('OVERPAYMENT')
  correctMovement(book,{id:m.id,reason:'Salah bayar'},spec.dueOn)
  reviseBill(book,id,empty,'Batalkan catatan',true)
  const reopened=validateBook(book)
  expect(reopened.bills[0].state).toBe('cancelled')
  expect(reopened.movements).toHaveLength(2)
  expect(reopened.accounts[0].balance).toBe(500000)
})
