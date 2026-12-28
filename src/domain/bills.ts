import {ensure} from './errors'
import {type Book,type Bill,type Direction,type Movement,type Parts,uid,findById} from './model'
import {amount,add,sum,rupiah} from './money'
import {source} from './accounts'
import {validDay} from './day'

export type BillInput=Omit<Bill,'id'|'agreementId'|'profileId'|'state'|'number'>
export type AgreementInput={party:string,partyId?:string,label:string,direction:Direction,bills:BillInput[]}

export function checkParts(total:number,parts?:Parts) {
  if(!parts)return
  const values=Object.values(parts).filter((v):v is number=>v!==undefined)
  const combined=sum(values.map(v=>amount(v,true)))
  const diff=total-combined
  ensure(diff>=0&&(values.length<3||diff===0),'PARTS_MISMATCH',
    diff<0?`Rincian melebihi tagihan sebesar ${rupiah(-diff)}.`:`Rincian masih kurang ${rupiah(diff)} dari tagihan resmi.`)
}
export function validateBill(book:Book,bill:BillInput,dir:Direction,p=book.activeProfileId){
  amount(bill.amount)
  ensure(validDay(bill.dueOn),'INVALID_DATE')
  ensure(amount(bill.openingPaid,true)<=bill.amount,'OVERPAYMENT')
  checkParts(bill.amount,bill.parts)
  if(bill.sourceId!==undefined){
    ensure(dir==='payable','SOURCE_MISMATCH')
    source(book,bill.sourceId,p)
  }
}
export function saveAgreement(book:Book,input:AgreementInput){
  const {partyId,direction,bills}=input
  const p=book.activeProfileId
  ensure(input.label.trim() && input.label.trim().length<=100,'INVALID_NAME')
  ensure(bills.length>0,'INCOMPLETE')
  const party=partyId?findById(book.parties,partyId):{id:uid(),profileId:p,label:input.party.trim()}
  ensure(party.label.length>0 && party.label.length<=100,'INVALID_NAME')
  ensure(party.profileId===p,'PROFILE_MISMATCH')
  const agreement={id:uid(),profileId:p,label:input.label.trim(),partyId:party.id,direction}
  const rows=bills.map((bill,i):Bill=>{
    validateBill(book,bill,direction,p)
    return {...bill,profileId:p,id:uid(),number:i+1,agreementId:agreement.id,state:'active'}
  })
  sum(rows.map(b=>b.amount))
  if(!partyId)book.parties.push(party)
  book.agreements.push(agreement)
  book.bills.push(...rows)
  return agreement
}
export function amountByTarget(moves:Movement[]){
  const result=new Map<string,number>()
  for(const move of moves) {
    if(!move.target)continue
    const key=move.target
    const delta=move.reversesId?-move.amount:move.amount
    const paid=add(result.get(key)??0,delta)
    ensure(paid>=0,'INVALID_BOOK')
    result.set(key,paid)
  }
  return result
}
export function remaining(bill:Bill,moves:Movement[]|Map<string,number>){
  const paid=add(bill.openingPaid,(moves instanceof Map?moves:amountByTarget(moves)).get(bill.id)??0)
  ensure(paid<=bill.amount,'OVERPAYMENT')
  return bill.state==='cancelled'?0:bill.amount-paid
}
export function previewRevision(book:Book,id:string,value:BillInput,reason:string,cancel=false){
  const original=findById(book.bills,id)
  ensure(original.profileId===book.activeProfileId,'PROFILE_MISMATCH')
  ensure(original.state==='active'&&reason.trim(),'INCOMPLETE')
  const agreement=findById(book.agreements,original.agreementId)
  const claimed=sum(book.matches.filter(m=>m.kind==='opening'&&m.target===id).map(m=>m.amount))
  ensure(value.openingPaid>=claimed,'OVERPAYMENT',`Bukti pembayaran awal sudah mencapai ${rupiah(claimed)}. Periksa bukti terkait.`)
  validateBill(book,value,agreement.direction)
  const updated:Bill={...value,id:original.id,profileId:original.profileId,agreementId:original.agreementId,
    number:original.number,state:cancel?'cancelled':'active'}
  const totals=amountByTarget(book.movements)
  const rest=remaining(updated,totals)
  if(cancel)ensure(!original.openingPaid&&!updated.openingPaid&&!totals.get(id),'OVERPAYMENT',
    'Periksa pembayaran awal dan koreksi transaksi yang masih tercatat sebelum membatalkan tagihan.')
  return {original,updated,rest}
}
export function reviseBill(book:Book,id:string,value:BillInput,reason:string,cancel=false){
  const {original,updated}=previewRevision(book,id,value,reason,cancel)
  book.bills[book.bills.indexOf(original)]=updated
  return original
}
export function billIndex(book:Book,p=book.activeProfileId){
  const parties=new Map(book.parties.filter(i=>i.profileId===p).map(i=>[i.id,i]))
  const agreements=new Map(book.agreements.filter(i=>i.profileId===p).map(i=>[i.id,i]))
  const totals=amountByTarget(book.movements)
  return book.bills.filter(b=>b.profileId===p).map(bill=>{
    const agreement=agreements.get(bill.agreementId)!
    const party=parties.get(agreement.partyId)!
    const rest=remaining(bill,totals)
    return {bill,agreement,party,rest}
  })
}
export type BillRow=ReturnType<typeof billIndex>[number]
