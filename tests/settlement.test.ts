import {expect,test} from 'vitest'
import {available,saveAccount} from '../src/domain/accounts'
import {newBook} from '../src/domain/model'
import {saveAgreement,remaining} from '../src/domain/bills'
import {events,saveSchedule,occurrenceKey} from '../src/domain/schedules'
import {settle,recordCash} from '../src/domain/settlement'
import {validateBook} from '../src/storage/schema'

export const today='2027-01-13'
test('K09 K03 pembayaran serta penerimaan terkait janji satu kali, penolakan utuh',()=>{
  const book=newBook('personal','Asia/Jakarta')
  const a=saveAccount(book,{label:'A',balance:1000000,shares:[{profileId:'personal',amount:1000000}]})
  const common={party:'A',label:'Cicilan',bills:[{dueOn:today,amount:900000,impact:'normal' as const,openingPaid:0}]}
  saveAgreement(book,{...common,direction:'payable'})
  saveAgreement(book,{...common,direction:'receivable',bills:[{...common.bills[0],amount:800000}]})
  const [debt,owed]=book.bills
  const pay={accountId:a.id,amount:500000,happenedOn:today,target:debt.id}
  settle(book,pay,today)
  expect(available(book)).toBe(500000)
  expect(remaining(debt,book.movements)).toBe(400000)
  const before=structuredClone(book)
  expect(()=>settle(book,{...pay,amount:400001},today)).toThrow('OVERPAYMENT')
  expect(book).toEqual(before)
  const s=saveSchedule(book,{kind:'promise',startOn:today,frequency:'once',label:'Titipan',amount:800000,impact:'unknown',billId:owed.id})
  settle(book,{...pay,amount:300000,target:occurrenceKey(s.id,today)},today)
  expect(remaining(owed,book.movements)).toBe(500000)
  expect(events(book,today)[0].rest).toBe(500000)
  expect(available(validateBook(book))).toBe(800000)
  expect(book.movements).toHaveLength(2)
})
test('K13 jadwal bulanan hanya dilunasi per kejadian. Arus bebas tidak menutup jadwal',()=>{
  const book=newBook('personal','Asia/Jakarta')
  const a=saveAccount(book,{label:'A',balance:0,shares:[{profileId:'personal',amount:0}]})
  const s=saveSchedule(book,{kind:'expense',startOn:'2027-01-31',frequency:'monthly',label:'Air',amount:50000,impact:'normal',sourceId:a.id})
  const cash={kind:'in' as const,label:'Honor',happenedOn:today,amount:300000,accountId:a.id}
  recordCash(book,cash,today)
  expect(events(book,'2027-03-31')).toHaveLength(3)
  const input={target:occurrenceKey(s.id,'2027-02-28'),accountId:a.id,amount:50000,happenedOn:'2027-02-28'}
  expect(()=>settle(book,input,today)).toThrow('INVALID_DATE')
  settle(book,input,'2027-02-28')
  expect(events(validateBook(book),'2027-03-31').map(e=>e.dueOn)).toEqual(['2027-01-31','2027-03-31'])
  expect(available(book)).toBe(250000)
  expect(()=>recordCash(book,{...cash,kind:'out'},today)).toThrow('INSUFFICIENT_FUNDS')
  const bogus=structuredClone(book)
  bogus.movements[1].amount++
  expect(()=>validateBook(bogus)).toThrow()
})
