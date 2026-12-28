import { ensure, DomainError, type ErrorCode } from '../domain/errors'
import { type Book,type Change,type ProfileId,type Revision,sameVersion } from '../domain/model'
import { add } from '../domain/money'
import { draftBook } from '../domain/draft'
import { open,seal,type Key } from '../storage/crypto'
import { readSlot,writeActive } from '../storage/books'
import { validateBook } from '../storage/schema'
import { applyCommand,type Command } from './commands'

export type Mutation={operationId:string,expected:Revision,profileId:ProfileId,command:Command}
type Receipt={operationId:string,appliedAt:string,affectedIds:string[]}
export type Result={ok:true,book:Book,data:Receipt,size:number}|{ok:false,code:ErrorCode,detail?:string}

export function canonical(value:unknown):string {
  return JSON.stringify(value,(_,v)=>v && typeof v==='object'&&!Array.isArray(v)?
    Object.fromEntries(Object.entries(v).sort(([a],[b])=>a<b?-1:a>b?1:0)):v)
}
function receipt(book:Book,change:Change,size:number):Result{
  return {ok:true,book,size,data:{operationId:change.operationId,appliedAt:change.createdAt,affectedIds:change.affectedIds}}
}

export function stageChange(book:Book,command:Command,operationId:string,request:string){
  const profileId=book.activeProfileId
  const next=draftBook(book)
  const effects=applyCommand(next,command)
  const createdAt=new Date().toISOString()
  const change={operationId,profileId,kind:command.kind,request,createdAt,...effects}
  next.changes.push(change)
  next.updatedAt=createdAt
  next.revision.sequence=add(next.revision.sequence,1)
  return {book:validateBook(next),change}
}

export async function commit(input:Mutation,key:Key,allowed:()=>boolean,known?:Book):Promise<Result>{
  const {operationId,profileId,expected,command}=input
  try{
    ensure(key.purpose==='local' && allowed(),'LOCKED')
    const request=canonical(command)
    const current=async()=>{
      const slot=await readSlot()
      ensure(allowed()&&slot&&!slot.restorePending,'LOCKED')
      const book=known&&sameVersion(known.revision,slot.revision)?known:await open(slot.data,key)
      ensure(allowed(),'LOCKED')
      const prior=book.changes.find(c=>c.operationId===operationId)
      if(prior)ensure(prior.request===request && prior.profileId===profileId,'DUPLICATE_CONFLICT')
      return {book,prior,size:slot.data.length}
    }
    // A new command can prepare its draft from the unlocked snapshot. The
    // atomic write below still reads and verifies the persisted revision.
    // Replays must return the current stored book, including any later edits.
    const fresh=known&&sameVersion(known.revision,expected)&&
      !known.changes.some(c=>c.operationId===operationId)&&command.kind!=='receiveTransfer'
    const {book,prior,size}=fresh?{book:known,prior:undefined,size:0}:await current()
    if(prior)return receipt(book,prior,size)
    if(command.kind==='receiveTransfer'&&book.transfers.some(t=>t.id===command.id&&t.profileId===profileId&&t.state==='received')){
      const original=book.changes.findLast(c=>c.affectedIds.includes(command.id)&&['receiveTransfer','reconcile','match','sendTransfer'].includes(c.kind))
      if(original)return receipt(book,original,size)
    }
    ensure(sameVersion(expected,book.revision),'STALE_REVISION')
    ensure(book.activeProfileId===profileId,'PROFILE_MISMATCH')
    const {book:valid,change}=stageChange(book,command,operationId,request)
    const data=await seal(valid,key)
    try{
      await writeActive(expected,data,allowed)
    }catch(e){
      if(e instanceof DomainError && e.code==='STALE_REVISION'){
        const latest=await current()
        if(latest.prior)return receipt(latest.book,latest.prior,latest.size)
      }
      throw e
    }
    return receipt(valid,change,data.length)
  }catch(e){
    return e instanceof DomainError ? {ok:false,code:e.code,detail:e.detail}:{ok:false,code:'WRITE_FAILED'}
  }
}
