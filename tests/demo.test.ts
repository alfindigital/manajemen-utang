import {describe,it,expect,vi} from 'vitest'
import {createDemoBook,editDemo} from '../src/application/demo'
import {addDays,dayIn} from '../src/domain/day'
import {project} from '../src/domain/projection'
import {compare} from '../src/domain/priority'
import {shareOf} from '../src/domain/accounts'
import {uid} from '../src/domain/model'
import {validateBook} from '../src/storage/schema'

describe('Data demo terpisah dan dapat dicoba',()=>{
  it.each(['2026-12-31','2027-01-31','2028-02-29'])('tanggal bergerak dari %s di Jakarta',date=>{
    vi.useFakeTimers()
    try{
      vi.setSystemTime(new Date(date+'T00:15:00+07:00'))
      const book=createDemoBook()
      expect(book.activeProfileId).toBe('business')
      expect(dayIn(book.timeZone)).toBe(date)
      expect(validateBook(book)).toEqual(book)
      const q={profileId:'business',today:date,horizon:30} as const
      const p=project(book,q)
      expect(p).toMatchObject({status:'ready',available:2000000,firstGap:{day:addDays(date,2),amount:400000},endGap:650000,receivable:800000})
      expect(p.reminders[0]).toMatchObject({rest:800000,schedule:{kind:'promise'}})
      expect(p.needs[0].remaining).toBe(1500000)
      expect(compare(book,q).suggested?.firstGap).toMatchObject({day:addDays(date,1),amount:400000})
      const personal=project(book,{...q,profileId:'personal'})
      expect(personal).toMatchObject({status:'ready',available:2100000,firstGap:null,after:1600000})
      expect(Object.values(personal.bySource).some(g=>g.amount===400000)).toBe(true)
      const joint=book.accounts.find(a=>a.shares.length===2)!
      expect([joint.balance,shareOf(joint,'business'),shareOf(joint,'personal')]).toEqual([3000000,2000000,1000000])
    }finally{vi.useRealTimers()}
  })
  it('percobaan gagal, berhasil, ketuk ulang dan reset tidak mengubah buku asal',()=>{
    const book=createDemoBook()
    const before=structuredClone(book)
    const query={profileId:'business',today:dayIn(book.timeZone),horizon:30} as const
    const p=project(book,query)
    const account=book.accounts.find(a=>a.shares.some(s=>s.profileId==='business'))!
    const input={accountId:account.id,happenedOn:query.today,target:p.reminders[0].key,amount:800000}
    const c={kind:'settle',input} as const
    expect(()=>editDemo(book,{...c,input:{...input,amount:800001}})).toThrow()
    const id=uid()
    const next=editDemo(book,c,id)
    expect(project(next,query)).toMatchObject({available:2800000,receivable:0,firstGap:null,after:150000})
    expect(editDemo(next,c,id)).toBe(next)
    expect(()=>editDemo(next,{kind:'horizon',days:7},id)).toThrow()
    expect(book).toEqual(before)
    expect(createDemoBook().bookId).not.toBe(book.bookId)
  })
})
