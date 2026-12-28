import {draftBook} from './draft'
import {type Book,type Movement,type Transfer,findById,uid} from './model'
import {validDay} from './day'
import {amount} from './money'
import {ensure} from './errors'
import {readyAccount,source} from './accounts'
import {applyCash} from './settlement'

export type TransferInput=Pick<Transfer,'fromId'|'toId'|'amount'|'sentOn'|'receivedOn'>

function leg(t:Transfer,incoming:boolean,covered=false):Movement{
  return {id:uid(),profileId:t.profileId,transferId:t.id,amount:t.amount,
    accountId:incoming?t.toId:t.fromId,kind:incoming?'in':'out',
    label:incoming?'Perpindahan masuk':'Perpindahan keluar',happenedOn:incoming?t.receivedOn!:t.sentOn,
    balanceEffect:covered?'covered':'direct'}
}
export function sendTransfer(book:Book,input:TransferInput,today:string){
  ensure(input.fromId!==input.toId,'SOURCE_MISMATCH','Pilih dua rekening yang berbeda.')
  ensure(validDay(input.sentOn)&&input.sentOn<=today,'INVALID_DATE')
  amount(input.amount)
  readyAccount(book,input.fromId)
  readyAccount(book,input.toId)
  const next=draftBook(book)
  const t:Transfer={id:uid(),profileId:book.activeProfileId,fromId:input.fromId,toId:input.toId,
    amount:input.amount,state:'in_transit',sentOn:input.sentOn}
  applyCash(next,t.fromId,-t.amount)
  next.movements.push(leg(t,false))
  next.transfers.push(t)
  if(input.receivedOn!==undefined)receiveTransfer(next,t.id,input.receivedOn,today)
  Object.assign(book,next)
  return t
}
export function receiveTransfer(book:Book,id:string,day:string,today:string,covered=false){
  const t=findById(book.transfers,id)
  ensure(t.profileId===book.activeProfileId,'PROFILE_MISMATCH')
  ensure(t.state!=='reversed','DUPLICATE_CONFLICT')
  if(t.state==='received'){
    const prior=book.movements.find(m=>m.transferId===id&&m.kind==='in'&&!m.reversesId)
    ensure(prior,'INVALID_BOOK')
    return prior
  }
  ensure(validDay(day)&&t.sentOn<=day&&day<=today,'INVALID_DATE')
  source(book,t.toId)
  if(!covered)applyCash(book,t.toId,t.amount)
  t.state='received'
  t.receivedOn=day
  const move=leg(t,true,covered)
  book.movements.push(move)
  return move
}
export function reverseTransfer(book:Book,id:string,reason:string,today:string){
  const next=draftBook(book)
  const t=findById(next.transfers,id)
  ensure(t.profileId===next.activeProfileId,'PROFILE_MISMATCH')
  ensure(t.state!=='reversed','DUPLICATE_CONFLICT')
  ensure(reason.trim(),'INCOMPLETE')
  readyAccount(next,t.fromId)
  readyAccount(next,t.toId)
  const legs=next.movements.filter(m=>m.transferId===id)
  for(const m of legs){
    // A link to an already correct balance recorded a receipt but moved no
    // cash. A resolved observation, on the other hand, applied the receipt.
    const changedBalance=m.balanceEffect==='direct'||next.matches.some(match=>
      match.kind==='transfer'&&match.movementId===m.id&&match.observationId!==undefined)
    if(changedBalance)applyCash(next,m.accountId,m.kind==='in'?-m.amount:m.amount)
    next.movements.push({...m,id:uid(),kind:m.kind==='in'?'out':'in',reversesId:m.id,reason:reason.trim(),happenedOn:today})
  }
  t.state='reversed'
  Object.assign(book,next)
  return t
}
