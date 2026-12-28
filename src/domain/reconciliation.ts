import {draftBook} from './draft'
import {allocate,accountsOf,bump,pendingFor,readyAccount,source} from './accounts'
import {type Book,type ProfileId,type Share,type Observation,type Match,uid,findById} from './model'
import {add,amount,sum} from './money'
import {ensure} from './errors'
import {validDay} from './day'
import {isSimilar,prepareMovement} from './settlement'
import {receiveTransfer} from './transfers'
import {shareOf} from './accounts'

export type Link=Pick<Match,'kind'|'evidenceId'|'target'|'movementId'|'amount'|'happenedOn'>
export type MatchInput={accountId:string,link:Link,reason:string,confirmedDuplicate?:boolean}
export type ReconcileInput={observationId:string,reason:string,shares:Share[],link?:Link,adjustment?:number,withdraw?:boolean,confirmedDuplicate?:boolean}

export function blockedAccounts(book:Book,p:ProfileId=book.activeProfileId){
  return accountsOf(book,p).filter(a=>pendingFor(book,a.id)).map(a=>a.id)
}
export function observe(book:Book,accountId:string,balance:number){
  amount(balance,true)
  const a=readyAccount(book,accountId)
  const observedAt=new Date().toISOString()
  if(balance===a.balance){a.verifiedAt=observedAt;return null}
  const ob:Observation={id:uid(),accountId,observedBalance:balance,observedAt,
    previousBalance:a.balance,accountVersionAtOpen:a.stateVersion,state:'pending',delta:balance-a.balance}
  book.observations.push(ob)
  return ob
}

function attach(book:Book,input:MatchInput,today:string,observationId?:string){
  const {accountId,link,reason}=input
  const profileId=book.activeProfileId
  const evidenceId=link.evidenceId.trim().toLowerCase()
  ensure(evidenceId&&evidenceId.length<=100&&reason.trim()&&reason.length<=500,'INCOMPLETE')
  ensure(validDay(link.happenedOn)&&link.happenedOn<=today,'INVALID_DATE')
  ensure(!book.matches.some(m=>m.evidenceId.toLowerCase()===evidenceId),'DUPLICATE_CONFLICT','Kode bukti ini sudah dipakai. Periksa riwayat pencocokan.')
  amount(link.amount)
  const match:Match={...link,accountId,profileId,evidenceId,reason:reason.trim(),observationId,id:uid()}
  let effect=0
  if(link.kind==='opening'){
    const b=findById(book.bills,link.target)
    ensure(b.profileId===profileId&&b.state==='active'&&!link.movementId,'PROFILE_MISMATCH')
    const previous=book.matches.filter(m=>m.kind==='opening'&&m.target===b.id).map(m=>m.amount)
    ensure(add(sum(previous),link.amount)<=b.openingPaid,'OVERPAYMENT')
  }else if(link.kind==='transfer'){
    const t=findById(book.transfers,link.target)
    ensure(t.toId===accountId&&t.state==='in_transit'&&t.amount===link.amount,'DUPLICATE_CONFLICT','Pilih kiriman tertunda beserta nilai utuhnya.')
    const move=receiveTransfer(book,t.id,link.happenedOn,today,true)
    match.movementId=move.id
    effect=move.amount
  }else if(link.kind==='recorded'){
    const prior=findById(book.movements,link.movementId??'')
    ensure(prior.target && prior.profileId===profileId && prior.accountId===accountId&&prior.target===link.target,'PROFILE_MISMATCH')
    ensure(!prior.reversesId&&!book.movements.some(m=>m.reversesId===prior.id),'DUPLICATE_CONFLICT')
    const previous=book.matches.filter(m=>m.movementId===prior.id).map(m=>m.amount)
    ensure(add(sum(previous),link.amount)<=prior.amount,'OVERPAYMENT')
  }else{
    const move=prepareMovement(book,{accountId,amount:link.amount,happenedOn:link.happenedOn,target:link.target},today)
    ensure(input.confirmedDuplicate||!isSimilar(book,move),'DUPLICATE_CONFLICT',
      'Ada transaksi serupa. Pastikan bukti ini untuk pembayaran lain.')
    move.balanceEffect='covered'
    move.reason=match.reason
    match.movementId=move.id
    match.target=move.target!
    effect=move.kind==='in'?move.amount:-move.amount
    book.movements.push(move)
  }
  book.matches.push(match)
  return effect
}
export function matchEvidence(book:Book,input:MatchInput,today:string){
  readyAccount(book,input.accountId)
  const next=draftBook(book)
  attach(next,input,today)
  Object.assign(book,next)
  return next.matches.at(-1)!
}
export function reconcile(book:Book,input:ReconcileInput,today:string){
  const next=draftBook(book)
  const o=findById(next.observations,input.observationId)
  const a=source(next,o.accountId)
  ensure(o.state==='pending','DUPLICATE_CONFLICT')
  ensure(input.reason.trim()&&input.reason.length<=500,'INCOMPLETE','Isi alasan pencocokan.')
  if(!input.withdraw){
    ensure(a.stateVersion===o.accountVersionAtOpen&&o.previousBalance===a.balance,'STALE_REVISION')
    ensure(a.shares.length===input.shares.length&&a.shares.every(s=>input.shares.some(q=>s.profileId===q.profileId)),'PROFILE_MISMATCH')
    const allocation=allocate(o.observedBalance,input.shares)
    const effect=input.link?attach(next,{accountId:a.id,reason:input.reason,link:input.link,
      confirmedDuplicate:input.confirmedDuplicate},today,o.id):0
    const adjustment=input.link?input.adjustment??0:o.delta
    if(input.link?.kind==='transfer'){
      const after=allocation.shares.find(s=>s.profileId===next.activeProfileId)!
      ensure(after.amount - shareOf(a,next.activeProfileId)! === effect || adjustment!==0,'OVER_ALLOCATED','Periksa bagian penerima. Kenaikannya harus sesuai jumlah kiriman.')
    }
    ensure(add(effect,adjustment)===o.delta,'INCOMPLETE','Jelaskan sisa selisih sebelum menyimpan.')
    a.balance=o.observedBalance
    a.shares=allocation.shares
    a.verifiedAt=o.observedAt
    bump(a)
    o.adjustment=adjustment
  }
  o.reason=input.reason.trim()
  o.state=input.withdraw?'withdrawn':'resolved'
  o.closedAt=new Date().toISOString()
  Object.assign(book,next)
  return o
}
