import {settle} from '../src/domain/settlement'
import {saveAccount} from '../src/domain/accounts'
import {test,expect} from 'vitest'
import {newBook} from '../src/domain/model'
import {saveSchedule,expand,events,reviseOccurrence,reviseSeries} from '../src/domain/schedules'
import {saveAgreement} from '../src/domain/bills'
import {available} from '../src/domain/accounts'
import {validateBook} from '../src/storage/schema'

const spec={label:'Listrik',kind:'expense' as const,startOn:'2027-01-31',frequency:'monthly' as const,amount:200000,impact:'normal' as const}
test('K13 tanggal 31 kembali pada Maret, satu pengecualian tidak mengubah bulan lain',()=>{
  const book=newBook('personal','Asia/Jakarta')
  const plan=saveSchedule(book,spec)
  expect(expand(plan,'2027-03-31').map(e=>e.dueOn)).toEqual(['2027-01-31','2027-02-28','2027-03-31'])
  reviseOccurrence(book,plan.id,'2027-02-28',null,'Libur')
  expect(events(validateBook(book),'2027-03-31').map(e=>e.dueOn)).toEqual(['2027-01-31','2027-03-31'])
  expect(()=>reviseOccurrence(book,plan.id,'2027-02-27',5000,'Tidak ada')).toThrow()
  reviseSeries(book,plan.id,'2027-03-31',{...spec,startOn:'2027-03-31',amount:420000},'Baru')
  expect(events(validateBook(book),'2027-04-30').map(e=>e.rest)).toEqual([200000,420000,420000])
})
test('K03 K04 gaji dan janji bayar tetap pengingat dan tidak menaikkan kas',()=>{
  const book=newBook('business','Asia/Makassar')
  saveAgreement(book,{label:'Cetak',direction:'receivable',party:'A',bills:[{amount:800000,openingPaid:0,dueOn:spec.startOn,impact:'unknown'}]})
  saveSchedule(book,{...spec,kind:'income',amount:5000000,frequency:'once'})
  saveSchedule(book,{...spec,kind:'promise',amount:800000,frequency:'once',billId:book.bills[0].id})
  expect(events(book,'2027-03-31')).toHaveLength(2)
  expect(available(book)).toBe(0)
  expect(()=>saveSchedule(book,{...spec,kind:'promise',billId:book.bills[0].id})).toThrow()
  expect(()=>saveSchedule(book,{...spec,endOn:'2027-01-01'})).toThrow()
})

test('K13 perubahan nominal Februari mempertahankan acuan tanggal 31, termasuk setelah pemulihan',()=>{
  const book=newBook('personal','Asia/Jakarta')
  const plan=saveSchedule(book,spec)
  const modified=reviseSeries(book,plan.id,'2027-02-28',{...spec,startOn:'2027-02-28',amount:300000},'Harga baru')
  const reopened=validateBook(JSON.parse(JSON.stringify(book)))
  const dates=(book:typeof reopened)=>events(book,'2027-05-31').map(e=>e.dueOn)
  expect(dates(reopened)).toEqual(['2027-01-31','2027-02-28','2027-03-31','2027-04-30','2027-05-31'])
  const a=saveAccount(reopened,{label:'Tunai',balance:500000,shares:[{profileId:'personal',amount:500000}]})
  settle(reopened,{target:modified.id+'@2027-02-28',accountId:a.id,amount:300000,happenedOn:'2027-02-28'},'2027-02-28')
  expect(dates(validateBook(reopened))).toEqual(['2027-01-31','2027-03-31','2027-04-30','2027-05-31'])
  reviseSeries(reopened,modified.id,'2027-04-30',{...spec,startOn:'2027-05-02'},'Pindah ke tanggal 2')
  expect(dates(validateBook(reopened))).toEqual(['2027-01-31','2027-03-31','2027-05-02'])
  const bad=structuredClone(reopened)
  Object.assign(bad.schedules[1],{anchorDay:12})
  expect(()=>validateBook(bad)).toThrow()
})
