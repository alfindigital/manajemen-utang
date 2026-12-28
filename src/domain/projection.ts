import {type Book,type ProfileId,type Period,type Impact,findById,step} from './model'
import {accountsOf,available,shareOf} from './accounts'
import {sourceGaps} from './sources'
import {blockedAccounts} from './reconciliation'
import {billIndex} from './bills'
import {events} from './schedules'
import {type Day,addDays} from './day'
import {sum,add} from './money'

export type Query={profileId:ProfileId,today:Day,horizon:Period}
export type Need={key:string,label:string,detail:string,installment?:number,dueOn:Day,day:Day,remaining:number,sourceId?:string,impact:Impact,impactNote?:string}
export type Gap={day:Day,amount:number,triggerKeys:string[],availableBefore:number}
export type Daily={day:Day,items:Need[],need:number,cumulative:number,before:number|null,after:number|null}

export function project(book:Book,query:Query){
  const {profileId,today,horizon}=query
  const profile=findById(book.profiles,profileId)
  const through=addDays(today,horizon-1)
  const pending=step.options.filter(name=>profile.checks[name]==='pending')
  const blocked=blockedAccounts(book,profileId)
  const status=blocked.length?'blocked':pending.length?'incomplete':'ready'
  const accounts=accountsOf(book,profileId)
  const asOf=accounts.map(a=>a.verifiedAt).sort()[0] as string|undefined
  const cash=status==='ready'?available(book,profileId):null
  const bills=billIndex(book,profileId).filter(r=>r.rest>0)
  const schedule=events(book,through,profileId)
  const reminders=schedule.filter(r=>r.schedule.kind!=='expense')
  const needs:Need[]=[]
  for(const {bill,agreement,party,rest} of bills){
    if(agreement.direction==='receivable'||bill.dueOn>through)continue
    needs.push({key:bill.id,label:party.label,detail:agreement.label,installment:bill.number,dueOn:bill.dueOn,remaining:rest,
      day:bill.dueOn<today?today:bill.dueOn,sourceId:bill.sourceId,impact:bill.impact,impactNote:bill.impactNote})
  }
  for(const {schedule:s,key,dueOn,rest} of schedule){
    if(s.kind!=='expense')continue
    needs.push({key,label:s.label,detail:'Pengeluaran rutin',dueOn,remaining:rest,day:dueOn<today?today:dueOn,
      sourceId:s.sourceId,impact:s.impact,impactNote:s.impactNote})
  }
  needs.sort((a,b)=>a.dueOn.localeCompare(b.dueOn)||a.key.localeCompare(b.key))
  const groups=new Map<Day,Need[]>()
  for(const row of needs){
    const group=groups.get(row.day)
    if(group)group.push(row)
    else groups.set(row.day,[row])
  }
  const rows:Daily[]=[]
  let firstGap:Gap|null=null
  let total=0
  for(const [day,items] of groups){
    const need=sum(items.map(r=>r.remaining))
    const before=cash===null?null:cash-total
    total=add(total,need)
    const after=cash===null?null:cash-total
    rows.push({day,items,need,cumulative:total,before,after})
    if(!firstGap&&after!==null&&after<0){
      firstGap={day,amount:-after,availableBefore:before!,triggerKeys:items.map(r=>r.key)}
    }
  }
  const after=cash===null?null:cash-total
  const endGap=after===null?null:Math.max(0,-after)
  const receivables=bills.filter(r=>r.agreement.direction==='receivable')
  const debt=sum(bills.filter(r=>r.agreement.direction==='payable').map(r=>r.rest))
  const gaps=sourceGaps(needs,accounts.map(a=>({accountId:a.id,amount:shareOf(a,profileId)!,
    blocked:blocked.includes(a.id),incomplete:pending.some(k=>k!=='income')})))
  const bySource=Object.fromEntries(gaps.map(g=>[g.accountId,g]))
  return {query,status,asOf,pending,blocked,through,needs,rows,total,available:cash,firstGap,after,endGap,
    bySource,reminders,receivables,debt,receivable:sum(receivables.map(r=>r.rest))}
}
export type Projection=ReturnType<typeof project>
