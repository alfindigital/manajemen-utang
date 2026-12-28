import {draftBook} from './draft'
import {findById,type Book,type Movement,uid} from './model'
import {ensure} from './errors'
import {add} from './money'
import {applyCash,prepareMovement} from './settlement'
import {readyAccount} from './accounts'

export type CorrectionInput={id:string,reason:string,reviewedBalance?:boolean,replacement?:{amount:number,accountId:string,happenedOn:string}}
export const signed=(m:Movement)=>m.kind==='out'?-m.amount:m.amount

export function correctMovement(book:Book,correction:CorrectionInput,today:string){
  const {id,reason,replacement}=correction
  const next=draftBook(book)
  const original=findById(next.movements,id)
  ensure(!original.transferId,'SOURCE_MISMATCH','Koreksi perpindahan dari menu Rekening agar kedua saldonya tetap sesuai.')
  ensure(original.profileId===book.activeProfileId,'PROFILE_MISMATCH')
  readyAccount(next,original.accountId)
  if(replacement)readyAccount(next,replacement.accountId)
  if(original.balanceEffect==='covered'||book.matches.some(m=>m.movementId===id))ensure(correction.reviewedBalance,'RECONCILIATION_REQUIRED')
  ensure(!original.reversesId&&!next.movements.some(m=>m.reversesId===id),'DUPLICATE_CONFLICT')
  ensure(reason.trim()&&reason.length<=500,'INCOMPLETE','Tuliskan alasan koreksi.')
  const undo:Movement={...original,id:uid(),kind:original.kind==='in'?'out':'in',
    reversesId:id,replacesId:undefined,happenedOn:today,reason:reason.trim()}
  next.movements.push(undo)
  const replacementMove=replacement?prepareMovement(next,original.target?
    {accountId:replacement.accountId,amount:replacement.amount,happenedOn:replacement.happenedOn,target:original.reminder??original.target}:
    {accountId:replacement.accountId,amount:replacement.amount,happenedOn:replacement.happenedOn,
      kind:original.kind,label:original.label,agreementId:original.agreementId},today):undefined
  if(replacementMove){
    replacementMove.replacesId=original.id
    replacementMove.reason=reason.trim()
    replacementMove.balanceEffect=original.balanceEffect
    next.movements.push(replacementMove)
  }
  if(original.balanceEffect==='direct'){
    const net=new Map([[original.accountId,signed(undo)]])
    if(replacementMove){
      const account=replacementMove.accountId
      net.set(account,add(net.get(account)??0,signed(replacementMove)))
    }
    for(const [account,delta] of net)if(delta!==0)applyCash(next,account,delta)
  }else ensure(!replacementMove||replacementMove.accountId===original.accountId,'SOURCE_MISMATCH')
  Object.assign(book,next)
  return {undo,replacement:replacementMove}
}
