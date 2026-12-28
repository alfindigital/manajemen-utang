import {test,expect} from 'vitest'
import {project} from '../src/domain/projection'
import {newProfile,active} from '../src/domain/model'
import {saveAccount} from '../src/domain/accounts'
import {saveSchedule,occurrenceKey} from '../src/domain/schedules'
import {settle} from '../src/domain/settlement'
import {base,ready,bill,shop,query} from './scenarios'

test('K01 K02 profil terpisah, penyebab dan angka pada hari pertama',()=>{
  const book=shop()
  const a=project(book,query)
  expect(a.firstGap).toMatchObject({day:'2027-01-14',amount:400000,availableBefore:500000})
  expect(a.firstGap!.triggerKeys).toEqual([book.bills[1].id])
  expect(a.rows.map(r=>r.after)).toEqual([2000000,500000,-400000])
  book.profiles.push(newProfile('personal'))
  book.activeProfileId='personal'
  saveAccount(book,{label:'Rumah',balance:1600000,shares:[{profileId:'personal',amount:1600000}]})
  bill(book,'Rumah',600000,0)
  bill(book,'Cicilan',750000,1)
  ready(book)
  expect(project(book,{...query,profileId:'personal'}).after).toBe(250000)
  expect(project(book,query).firstGap?.amount).toBe(400000)
})
test('K04 pemasukan bukan kas sampai uang tercatat masuk',()=>{
  const book=base(300000)
  const s=saveSchedule(book,{kind:'income',frequency:'once',label:'Gaji',startOn:'2027-01-13',amount:5000000,impact:'normal'})
  bill(book,'Cicilan',700000,3)
  expect(project(book,query).firstGap?.amount).toBe(400000)
  settle(book,{target:occurrenceKey(s.id,s.startOn),accountId:book.accounts[0].id,happenedOn:s.startOn,amount:s.amount},s.startOn)
  expect(project(book,{...query,today:s.startOn}).after).toBe(4600000)
})
test('K12 K17 K18 hari yang sama, tunggakan, batas hari ketujuh dan data belum lengkap',()=>{
  const book=base(500000)
  bill(book,'A',300000,-3)
  bill(book,'B',300000,0)
  bill(book,'C',800000,1)
  bill(book,'D',100000,7)
  const p=project(book,query)
  expect(p.firstGap?.day).toBe(query.today)
  expect(p.firstGap?.triggerKeys).toHaveLength(2)
  expect([p.firstGap?.amount,p.endGap]).toEqual([100000,900000])
  expect(p.needs[0].dueOn).toBe('2027-01-08')
  expect(p.through).toBe('2027-01-17')
  active(book).checks.expenses='pending'
  expect(project(book,query)).toMatchObject({status:'incomplete',firstGap:null,endGap:null})
  const old=base(300000)
  bill(old,'A',400000,-3)
  expect(project(old,query).firstGap).toMatchObject({amount:100000,day:query.today})
})
