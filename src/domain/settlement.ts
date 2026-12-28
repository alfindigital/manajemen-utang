import {amountByTarget,remaining} from './bills'
import {bump,source,readyAccount} from './accounts'
import {validDay} from './day'
import {ensure} from './errors'
import {type Book,type Movement,findById,uid} from './model'
import {add,amount,rupiah} from './money'
import {events} from './schedules'

export type PaymentInput={accountId:string,amount:number,happenedOn:string,target:string,confirmedDuplicate?:boolean}
export type CashInput=Omit<PaymentInput,'target'>&{kind:Movement['kind'],label:string,agreementId?:string}
export function targetInfo(book:Book,key:string){
  if(key.includes('@')){
    const date=key.slice(-10)
    ensure(validDay(date),'INVALID_DATE')
    const item=events(book,date).find(r=>r.key===key)
    ensure(item,'OVERPAYMENT','Jadwal ini sudah selesai atau tidak ditemukan.')
    const s=item.schedule
    return {name:s.label,party:s.kind==='promise'?'Janji bayar':'Jadwal',total:item.amount,
      target:s.billId??key,reminder:s.billId?key:undefined,sourceId:s.sourceId,rest:item.rest,dueOn:item.dueOn,
      kind:s.kind==='expense'?'out' as const:'in' as const}
  }
  const bill=findById(book.bills,key)
  ensure(bill.profileId===book.activeProfileId,'PROFILE_MISMATCH')
  const a=findById(book.agreements,bill.agreementId)
  return {name:a.label,party:findById(book.parties,a.partyId).label,total:bill.amount,
    target:key,rest:remaining(bill,amountByTarget(book.movements)),sourceId:bill.sourceId,
    dueOn:bill.dueOn,reminder:undefined,kind:a.direction==='payable'?'out' as const:'in' as const}
}
export function enforceLimit(rest:number,value:number){
  ensure(amount(value)<=rest,'OVERPAYMENT',`Nominal melebihi sisa ${rupiah(rest)}. Periksa kembali jumlahnya.`)
}
export function applyCash(book:Book,accountId:string,delta:number){
  const account=readyAccount(book,accountId)
  const share=account.shares.find(s=>s.profileId===book.activeProfileId)!
  const next=add(share.amount,delta)
  const balance=add(account.balance,delta)
  ensure(next>=0&&balance>=0,'INSUFFICIENT_FUNDS',`Bagian rekening hanya ${rupiah(share.amount)}. Periksa saldo sebelum melanjutkan.`)
  share.amount=next
  account.balance=balance
  bump(account)
}
export function isSimilar(book:Book,m:Movement){
  const reversed=new Set(book.movements.map(r=>r.reversesId))
  return book.movements.some(old=>!old.reversesId&&!reversed.has(old.id)&&old.profileId===m.profileId&&
    old.accountId===m.accountId&&old.amount===m.amount&&old.happenedOn===m.happenedOn&&old.target===m.target&&
    old.kind===m.kind&&old.agreementId===m.agreementId)
}
export function prepareMovement(book:Book,input:CashInput|PaymentInput,today:string):Movement{
  const {accountId,happenedOn}=input
  const value=amount(input.amount)
  ensure(validDay(happenedOn)&&happenedOn<=today,'INVALID_DATE','Pilih tanggal ketika uang benar-benar berpindah, paling lambat hari ini.')
  source(book,accountId)
  const common={id:uid(),profileId:book.activeProfileId,accountId,amount:value,happenedOn,balanceEffect:'direct' as const}
  if('target' in input){
    const info=targetInfo(book,input.target)
    enforceLimit(info.rest,value)
    ensure(!info.sourceId||info.sourceId===accountId,'SOURCE_MISMATCH')
    return {...common,kind:info.kind,target:info.target,reminder:info.reminder,label:info.name}
  }
  const label=input.label.trim()
  ensure(label&&label.length<=100,'INVALID_NAME')
  if(input.agreementId){
    const a=findById(book.agreements,input.agreementId)
    ensure(a.profileId===book.activeProfileId,'PROFILE_MISMATCH')
    ensure((a.direction==='payable')===(input.kind==='in'),'SOURCE_MISMATCH')
  }
  return {...common,label,kind:input.kind,agreementId:input.agreementId}
}
function record(book:Book,input:PaymentInput|CashInput,today:string){
  const move=prepareMovement(book,input,today)
  ensure(input.confirmedDuplicate||!isSimilar(book,move),'DUPLICATE_CONFLICT',
    'Ada transaksi serupa. Periksa riwayat sebelum mencatat pembayaran lain.')
  applyCash(book,move.accountId,move.kind==='in'?move.amount:-move.amount)
  book.movements.push(move)
  return move
}
export const settle=(book:Book,input:PaymentInput,today:string)=>record(book,input,today)
export const recordCash=(book:Book,input:CashInput,today:string)=>record(book,input,today)
