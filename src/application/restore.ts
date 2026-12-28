import {ensure,DomainError} from '../domain/errors'
import {sameVersion,uid,type Revision} from '../domain/model'
import {type Key,seal,open,sealReceipt,openReceipt,keyForRecovery} from '../storage/crypto'
import {validateBook} from '../storage/schema'
import {readSlot,readRecovery,stageSlot,finishSlot,type Slot} from '../storage/books'
import type {BackupView} from './backup'

type Request={preview:BackupView,expected:Revision|null,confirmed:boolean}
type Allowed=()=>boolean
export async function stageRestoration({preview,expected,confirmed}:Request,access:Key,allowed:Allowed){
  ensure(allowed()&&access.purpose==='local','LOCKED')
  ensure(confirmed&&preview.ok,'INCOMPLETE')
  if(expected){
    const current=await readSlot()
    ensure(current&&!current.restorePending&&sameVersion(current.revision,expected),'STALE_REVISION')
    await open(current.data,access)
  }
  const book=validateBook(preview.book)
  book.revision.epoch=uid()
  const data=await seal(book,access)
  const check=await open(data,access)
  ensure(JSON.stringify(check)===JSON.stringify(book),'INVALID_BACKUP')
  const proof=await sealReceipt({revision:book.revision,checkedAt:new Date().toISOString()},access,true)
  await stageSlot(expected,data,proof,allowed)
  return {book,data}
}

// Only a valid local password can confirm a replacement or roll back an interrupted write.
export async function verifyRestoration(slot:Slot,credential:string|Key,allowed:Allowed,expected?:Uint8Array){
  ensure(slot.restorePending&&allowed(),'LOCKED')
  const record=await readRecovery(slot.revision)
  const access=typeof credential==='string'?await keyForRecovery(credential,record.salt):credential
  const proof=await openReceipt(record.proof,access,true).catch(()=>undefined)
  ensure(proof&&sameVersion(proof.revision,slot.revision),'INVALID_BOOK')
  let loaded
  try{
    if(expected)ensure(expected.length===slot.data.length&&expected.every((v,i)=>slot.data[i]===v),'INVALID_BOOK')
    loaded=await open(slot.data,access)
    ensure(sameVersion(loaded.revision,slot.revision),'INVALID_BOOK')
  }catch{
    const old=record.previous
    const previous=old?await open(old.data,access):null
    if(previous&&old)ensure(sameVersion(previous.revision,old.revision),'INVALID_BOOK')
    await finishSlot(slot.revision,old,false,allowed)
    return {book:previous,reverted:true,access,size:old?.data.length??0}
  }
  await finishSlot(slot.revision,slot,true,allowed)
  return {book:loaded,access,size:slot.data.length,reverted:false}
}

export async function restoreBackup(input:Request,access:Key,allowed:Allowed){
  const staged=await stageRestoration(input,access,allowed)
  ensure(allowed(),'LOCKED')
  const slot=await readSlot()
  ensure(slot?.restorePending&&sameVersion(staged.book.revision,slot.revision),'STALE_REVISION')
  const result=await verifyRestoration(slot,access,allowed,staged.data)
  if(result.reverted||!result.book)throw new DomainError('INVALID_BACKUP','Berkas gagal dibaca ulang. Kondisi sebelumnya sudah dikembalikan.')
  return {...result,book:result.book}
}
