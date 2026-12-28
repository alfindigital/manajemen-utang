import type {Book,Change,ProfileId} from '../domain/model'
import {shareOf} from '../domain/accounts'
import {DomainError,ensure} from '../domain/errors'
import {hasDay,occurrenceKey} from '../domain/schedules'
import type {Command} from '../application/commands'

const index=<T extends {id:string}>(rows:T[])=>new Map(rows.map(row=>[row.id,row]))
function same(ids:string[],expected:string[]){
  return ids.length===expected.length&&ids.every((id,i)=>id===expected[i])
}
function request(change:Change):Command{
  const command=JSON.parse(change.request)
  ensure(command?.kind===change.kind,'INVALID_BOOK')
  return command
}

// References in historical changes outlive schedule revisions, reversals and cancellations.
// Check their ownership and role, without requiring that a debt still be outstanding.
export function validateChanges(book:Book){
  const accounts=index(book.accounts),schedules=index(book.schedules)
  const movements=index(book.movements),bills=index(book.bills),agreements=index(book.agreements)
  const observations=index(book.observations),matches=index(book.matches),transfers=index(book.transfers)
  const observedLinks=new Map(book.matches.filter(m=>m.observationId).map(m=>[m.observationId,m]))
  const profiles=new Set(book.profiles.map(p=>p.id))
  function account(id:string,owner:ProfileId){
    const a=accounts.get(id)
    return a!==undefined&&shareOf(a,owner)!==undefined
  }
  function payable(id:string,owner:ProfileId){
    const bill=bills.get(id)
    if(bill)return bill.profileId===owner&&agreements.get(bill.agreementId)?.direction==='payable'
    const [key,date]=id.split('@'),s=schedules.get(key)
    return s?.profileId===owner&&s.kind==='expense'&&id===occurrenceKey(key,date)&&hasDay({...s,stoppedFrom:undefined},date)
  }
  function check(change:Change){
    const {affectedIds:ids,profileId:p}=change
    const [first,second,third]=ids
    const action=request(change)
    if(!profiles.has(p))return false
    switch(action.kind){
      case 'saveProfile':
      case 'switchProfile':
        return profiles.has(action.id)&&same(ids,[action.id])&&(action.kind!=='saveProfile'||action.id!==p)
      case 'horizon':
      case 'confirmStep':return same(ids,[p])
      case 'saveAccount':
        return ids.length===1&&account(first,p)&&action.account.shares.some(s=>s.profileId===p)
      case 'allocate':
        return same(ids,[action.id])&&account(first,p)&&action.shares.some(s=>s.profileId===p)
      case 'saveAgreement':
        return agreements.get(first)?.profileId===p&&ids.length===1+action.input.bills.length&&
          ids.slice(1).every((id,i)=>{
            const bill=bills.get(id)
            return bill?.agreementId===first&&bill.number===i+1
          })
      case 'reviseBill':
        return same(ids,[action.id])&&bills.get(first)?.profileId===p
      case 'saveSchedule':
        return ids.length===1&&schedules.get(first)?.profileId===p
      case 'reviseOccurrence':{
        const s=schedules.get(action.id)
        return s?.profileId===p&&same(ids,[occurrenceKey(s.id,action.dueOn)])&&hasDay(s,action.dueOn)
      }
      case 'reviseSeries':{
        const previous=schedules.get(first),next=schedules.get(second)
        return ids.length===2&&first===action.id&&first!==second&&previous?.profileId===p&&
          previous.stoppedFrom===action.dueOn&&next?.profileId===p&&next.kind===previous.kind&&next.startOn===action.input.startOn
      }
      case 'settle':
      case 'recordCash':{
        const m=movements.get(first)
        if(!m||m.profileId!==p||m.reversesId||m.replacesId||m.transferId||m.accountId!==action.input.accountId)return false
        if(action.kind==='recordCash')return !m.target&&ids.length===2&&second===m.accountId&&m.agreementId===action.input.agreementId
        return !!m.target&&ids.length===3&&second===m.accountId&&third===m.target&&(m.reminder??m.target)===action.input.target
      }
      case 'correctMovement':{
        const original=movements.get(first),undo=movements.get(second)
        if(original?.profileId!==p||first!==action.input.id||undo?.profileId!==p||undo.reversesId!==first)return false
        const expected=[first,second]
        if(action.input.replacement){
          const replacement=movements.get(third)
          if(replacement?.profileId!==p||replacement.replacesId!==first)return false
          expected.push(third)
        }
        if(original.target)expected.push(original.target)
        return same(ids,expected)&&undo.reason===change.reason?.trim()
      }
      case 'observe':return account(first,p)&&first===action.accountId&&
        (ids.length===1||ids.length===2&&observations.get(second)?.accountId===first)
      case 'match':{
        const link=matches.get(first)
        return ids.length===3&&link?.profileId===p&&link.accountId===second&&second===action.input.accountId&&
          link.target===third&&!link.observationId&&change.reason===link.reason
      }
      case 'reconcile':{
        const observation=observations.get(first),link=observedLinks.get(first)
        if(first!==action.input.observationId||observation?.accountId!==second||!account(second,p)||
          observation.state==='pending'||observation.reason!==change.reason)return false
        if(!link)return ids.length===2&&!action.input.link
        const reminder=link.movementId?movements.get(link.movementId)?.reminder:undefined
        return ids.length===3&&link.profileId===p&&link.accountId===second&&third===action.input.link?.target&&
          (third===link.target||third===reminder)
      }
      case 'sendTransfer':
      case 'reverseTransfer':{
        const t=transfers.get(first)
        return t?.profileId===p&&same(ids,[first,t.fromId,t.toId])&&(action.kind==='reverseTransfer'?
          action.id===first&&t.state==='reversed':action.input.fromId===second&&action.input.toId===third)
      }
      case 'receiveTransfer':{
        const t=transfers.get(first),m=movements.get(second)
        return ids.length===3&&first===action.id&&t?.profileId===p&&t.toId===third&&m?.profileId===p&&
          m.transferId===first&&m.accountId===third&&m.kind==='in'&&!m.reversesId
      }
      case 'saveOrder':
        return ids.length>0&&new Set(ids).size===ids.length&&same(ids,action.input.orderedKeys)&&ids.every(id=>payable(id,p))
      default:return false
    }
  }
  try{
    for(const change of book.changes)ensure(check(change),'INVALID_BOOK')
  }catch{throw new DomainError('INVALID_BOOK')}
}
