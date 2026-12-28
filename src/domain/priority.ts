import {type Book,type Order} from './model'
import {type Need,type Projection,type Query,project} from './projection'
import {ensure} from './errors'
import {formatDay} from './day'
import {add} from './money'

export type OrderInput=Pick<Order,'basis'|'orderedKeys'|'horizon'>
const high=(n:Need)=>Number(n.impact==='high')
function priority(a:Need,b:Need,today:string){
  const lateA=a.dueOn<today,lateB=b.dueOn<today
  if(lateA!==lateB)return lateA?-1:1
  const date=a.dueOn.localeCompare(b.dueOn)
  const impact=high(b)-high(a)
  return (lateA?date||impact:impact||date)||a.key.localeCompare(b.key)
}
function explain(n:Need,today:string){
  const reasons=[n.dueOn<today?'Terlambat sejak '+formatDay(n.dueOn):'Jatuh tempo '+formatDay(n.dueOn)]
  if(n.impact==='high')reasons.push('Dampak tinggi')
  if(n.impact==='unknown')reasons.push('Dampak belum dinilai')
  if(n.impactNote)reasons.push(n.impactNote)
  return reasons.join(' · ')
}
function simulate(p:Projection,order:Need[]){
  if(p.available===null)return null
  let free=p.available
  const bound=new Map(Object.values(p.bySource).map(g=>[g.accountId,g.available]))
  const gaps=new Map<string,number>()
  const items=order.map(need=>{
    const limit=need.sourceId?bound.get(need.sourceId)??0:free
    const cover=Math.min(need.remaining,free,limit)
    free-=cover
    if(need.sourceId)bound.set(need.sourceId,limit-cover)
    const uncovered=need.remaining-cover
    if(uncovered)gaps.set(need.day,add(gaps.get(need.day)??0,uncovered))
    return {need,cover,uncovered,reason:explain(need,p.query.today)}
  })
  const day=[...gaps.keys()].sort()[0]
  return {items,free,firstGap:day?{day,amount:gaps.get(day)!}:null}
}
export type Simulation=NonNullable<ReturnType<typeof simulate>>
export function basisFor(p:Projection){
  return JSON.stringify([p.query.today,p.needs.map(n=>[n.key,n.dueOn,n.remaining,n.sourceId??null,n.impact,n.impactNote??null])])
}
export function compare(book:Book,query:Query,keys?:string[]){
  const p=project(book,query)
  const basis=basisFor(p)
  const previous=book.orders.find(o=>o.profileId===query.profileId&&o.horizon===query.horizon)
  const stale=!!previous&&previous.basis!==basis
  const picked=keys??(stale?undefined:previous?.orderedKeys)
  const indexed=new Map(p.needs.map(n=>[n.key,n]))
  let custom=null
  if(picked){
    ensure(picked.length===indexed.size&&new Set(picked).size===picked.length&&picked.every(k=>indexed.has(k)),'STALE_ORDER')
    custom=simulate(p,picked.map(k=>indexed.get(k)!))
  }
  const previousKeys=new Set(previous?.orderedKeys)
  return {projection:p,dated:simulate(p,p.needs),suggested:simulate(p,[...p.needs].sort((a,b)=>priority(a,b,query.today))),
    custom,basis,stale,blockedBy:p.blocked,
    added:stale?p.needs.filter(n=>!previousKeys.has(n.key)):[],
    removed:stale?[...previousKeys].filter(k=>!indexed.has(k)):[]}
}
export function saveOrder(book:Book,input:OrderInput,today:string){
  const profileId=book.activeProfileId
  const c=compare(book,{profileId,horizon:input.horizon,today})
  ensure(!c.blockedBy.length,'RECONCILIATION_REQUIRED')
  ensure(c.dated&&c.dated.items.length,'INCOMPLETE')
  ensure(c.basis===input.basis,'STALE_ORDER')
  const expected=new Set(c.projection.needs.map(n=>n.key))
  ensure(expected.size===input.orderedKeys.length&&input.orderedKeys.every(key=>expected.delete(key)),'STALE_ORDER')
  const index=book.orders.findIndex(o=>o.profileId===profileId&&o.horizon===input.horizon)
  const order={...input,profileId,savedAt:new Date().toISOString()}
  if(index<0)book.orders.push(order)
  else book.orders[index]=order
}
