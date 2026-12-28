import {settle} from '../src/domain/settlement'
import {expect,test} from 'vitest'
import {available,saveAccount,assign} from '../src/domain/accounts'
import {newBook,newProfile} from '../src/domain/model'
import {saveAgreement,remaining} from '../src/domain/bills'
import {events,saveSchedule,occurrenceKey} from '../src/domain/schedules'
import {recordCash} from '../src/domain/settlement'
import {observe,reconcile,blockedAccounts,matchEvidence} from '../src/domain/reconciliation'
import {validateBook} from '../src/storage/schema'

const today='2027-01-14'
const shares=[{profileId:'personal' as const,amount:1_000_000},{profileId:'business' as const,amount:2_000_000}]
const setup=()=>{
  const book=newBook('personal','Asia/Jakarta')
  book.profiles.push(newProfile('business'))
  const a=saveAccount(book,{label:'Bersama',balance:3_000_000,shares})
  saveAgreement(book,{party:'Mesin',label:'Cetak',direction:'payable',bills:[{amount:900000,openingPaid:300000,dueOn:today,impact:'normal'}]})
  return {book,a,bill:book.bills[0]}
}
test('K07 K21 tahan rekening bersama, izinkan perubahan lain dan cocokkan sekali',()=>{
  const {book,a,bill}=setup()
  const b=saveAccount(book,{label:'Tunai',balance:0,shares:[{profileId:'personal',amount:0}]})
  const o=observe(book,a.id,2_950_000)!
  expect(o.delta).toBe(-50_000)
  for(const p of book.profiles)expect(blockedAccounts(book,p.id)).toEqual([a.id])
  const cash={kind:'in' as const,label:'Lain',amount:100,happenedOn:today,accountId:a.id}
  expect(()=>recordCash(book,cash,today)).toThrow('RECONCILIATION_REQUIRED')
  expect(()=>assign(book,a.id,shares)).toThrow('RECONCILIATION_REQUIRED')
  recordCash(book,{...cash,accountId:b.id},today)
  const link={kind:'newly_found' as const,target:bill.id,evidenceId:'A1',amount:50000,happenedOn:today}
  const input={observationId:o.id,reason:'Bayar terlewat',shares,link}
  expect(()=>reconcile(book,input,today)).toThrow('OVER_ALLOCATED')
  expect(()=>reconcile(book,{...input,reason:''},today)).toThrow('INCOMPLETE')
  expect(book.observations[0].state).toBe('pending')
  expect(book.movements).toHaveLength(1)
  const next=validateBook(book)
  next.revision.epoch=crypto.randomUUID()
  reconcile(next,{...input,shares:[{...shares[0],amount:950000},shares[1]]},today)
  expect(available(next)).toBe(950100)
  expect(available(next,'business')).toBe(2_000_000)
  expect(next.accounts[0].balance).toBe(2950000)
  expect(remaining(bill,next.movements)).toBe(550000)
  expect(blockedAccounts(validateBook(next),'personal')).toEqual([])
})
test('K20 bukti lama, bukti berbeda dan klaim ganda saat saldo sudah tepat',()=>{
  const {book,a,bill}=setup()
  const input={accountId:a.id,reason:'Cek mutasi',link:{kind:'opening' as const,evidenceId:'B1',target:bill.id,amount:300000,happenedOn:today}}
  matchEvidence(book,input,today)
  expect(remaining(bill,book.movements)).toBe(600000)
  expect(book.movements).toHaveLength(0)
  const link={...input.link,kind:'newly_found' as const}
  expect(()=>matchEvidence(book,{...input,link},today)).toThrow('DUPLICATE_CONFLICT')
  matchEvidence(book,{...input,link:{...link,evidenceId:'B2'}},today)
  expect(remaining(bill,book.movements)).toBe(300000)
  expect(available(validateBook(book))).toBe(1_000_000)
})
test('K16 kejadian sudah termasuk saldo tidak mengurangi proyeksi dua kali',()=>{
  const {book,a}=setup()
  const s=saveSchedule(book,{label:'Stok',kind:'expense',frequency:'once',amount:400000,startOn:today,impact:'normal'})
  const link={kind:'newly_found' as const,evidenceId:'S1',amount:400000,target:occurrenceKey(s.id,today),happenedOn:today}
  matchEvidence(book,{accountId:a.id,reason:'Terlihat di bank',link},today)
  expect(available(book)).toBe(1000000)
  expect(events(validateBook(book),today)).toHaveLength(0)
})

test('K03 K20 bukti janji yang sama dikenali lewat piutang dan sebaliknya',()=>{
  const book=newBook('business','Asia/Jakarta')
  const a=saveAccount(book,{label:'Toko',balance:0,shares:[{profileId:'business',amount:0}]})
  saveAgreement(book,{party:'Pembeli',label:'Order',direction:'receivable',bills:[{amount:800000,openingPaid:0,dueOn:today,impact:'normal'}]})
  const bill=book.bills[0]
  const s=saveSchedule(book,{kind:'promise',frequency:'once',billId:bill.id,startOn:today,amount:800000,label:'Janji',impact:'normal'})
  const key=occurrenceKey(s.id,today)
  settle(book,{target:key,amount:300000,happenedOn:today,accountId:a.id},today)
  const link={kind:'newly_found' as const,evidenceId:'Lain',target:key,amount:300000,happenedOn:today}
  const request={accountId:a.id,reason:'Cocokkan bukti kedua',link}
  const original=structuredClone(book)
  for(const target of [key,bill.id]){
    expect(()=>matchEvidence(book,{...request,link:{...link,target}},today)).toThrow('DUPLICATE_CONFLICT')
    expect(book).toEqual(original)
  }
  matchEvidence(book,{...request,confirmedDuplicate:true},today)
  expect(available(validateBook(book))).toBe(300000)
  expect(remaining(bill,book.movements)).toBe(200000)
  expect(events(book,today)[0].rest).toBe(200000)
})
