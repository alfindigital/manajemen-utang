import { bookSchema, basisSchema, type Book } from '../domain/model'
import {source} from '../domain/accounts'
import { ensure } from '../domain/errors'
import {allocate,available} from '../domain/accounts'
import {amountByTarget,validateBill,remaining} from '../domain/bills'
import {sum} from '../domain/money'
import {checkSchedule,hasDay,occurrenceKey} from '../domain/schedules'
import {validateMovements,validateReconciliation} from './relations'
import {validateChanges} from './changes'

export function unique<T,K extends string>(rows:T[], key:(row:T)=>K) {
  const seen=new Set<K>()
  for(const row of rows) {
    const k=key(row)
    ensure(!seen.has(k),'INVALID_BOOK')
    seen.add(k)
  }
  return seen
}
export function validateBook(input:unknown):Book {
  const parsed=bookSchema.safeParse(input)
  ensure(parsed.success,'INVALID_BOOK')
  const book=parsed.data
  const profiles=unique(book.profiles,p=>p.id)
  ensure(profiles.has(book.activeProfileId),'INVALID_BOOK')
  unique(book.changes,c=>c.operationId)
  unique(book.movements,m=>m.id)
  validateMovements(book)
  validateReconciliation(book)
  unique(book.accounts,a=>a.id)
  for(const a of book.accounts){
    allocate(a.balance,a.shares)
    for(const s of a.shares)ensure(profiles.has(s.profileId),'INVALID_BOOK')
  }
  for(const p of profiles)available(book,p)
  unique(book.parties,v=>v.id)
  unique(book.agreements,v=>v.id)
  unique(book.bills,v=>v.id)
  unique(book.bills,v=>v.agreementId+'-'+v.number)
  const parties=new Map(book.parties.map(p=>[p.id,p.profileId]))
  const agreements=new Map(book.agreements.map(a=>[a.id,a]))
  for(const p of book.parties)ensure(profiles.has(p.profileId),'INVALID_BOOK')
  const parents=new Set(book.bills.map(b=>b.agreementId))
  for(const a of book.agreements)ensure(parties.get(a.partyId)===a.profileId && parents.has(a.id),'INVALID_BOOK')
  const totals=amountByTarget(book.movements)
  for(const b of book.bills){
    const parent=agreements.get(b.agreementId)
    ensure(parent && parent.profileId===b.profileId,'INVALID_BOOK')
    validateBill(book,b,parent.direction,b.profileId)
    remaining(b,totals)
    if(b.state==='cancelled')ensure(!b.openingPaid&&!totals.get(b.id),'INVALID_BOOK')
  }
  for(const p of profiles)sum(book.bills.filter(b=>b.profileId===p).map(b=>b.amount))
  unique(book.schedules,s=>s.id)
  unique(book.exceptions,e=>occurrenceKey(e.scheduleId,e.dueOn))
  const schedules=new Map(book.schedules.map(s=>[s.id,s]))
  for(const s of book.schedules){
    ensure(profiles.has(s.profileId),'INVALID_BOOK')
    checkSchedule(book,s,s.profileId)
    if(s.stoppedFrom)ensure(hasDay({...s,stoppedFrom:undefined},s.stoppedFrom),'INVALID_BOOK')
  }
  for(const event of book.exceptions){
    const s=schedules.get(event.scheduleId)
    ensure(s&&hasDay(s,event.dueOn),'INVALID_BOOK')
  }
  unique(book.orders,o=>o.profileId+o.horizon)
  const bills=new Map(book.bills.map(b=>[b.id,b]))
  for(const order of book.orders){
    ensure(profiles.has(order.profileId),'INVALID_BOOK')
    const keys=unique(order.orderedKeys,k=>k)
    const [,items]=basisSchema.parse(JSON.parse(order.basis))
    unique(items,r=>r[0])
    ensure(items.length===keys.size,'INVALID_BOOK')
    for(const [key,dueOn,,accountId] of items){
      ensure(keys.has(key),'INVALID_BOOK')
      if(accountId)source(book,accountId,order.profileId)
      const b=bills.get(key)
      if(b)ensure(b.profileId===order.profileId&&agreements.get(b.agreementId)?.direction==='payable','INVALID_BOOK')
      else{
        const s=schedules.get(key.split('@')[0])
        ensure(s?.kind==='expense'&&s.profileId===order.profileId&&key===occurrenceKey(s.id,dueOn)&&hasDay({...s,stoppedFrom:undefined},dueOn),'INVALID_BOOK')
      }
    }
  }
  validateChanges(book)
  return book
}
