import { ensure, DomainError } from '../domain/errors'
import { z } from 'zod'
import { type Book, sameVersion,instant,revisionSchema } from '../domain/model'
import { b64, bytes, decoder, encoder, MAX_BYTES, raw, split, WORK, type Header } from './envelope'
import { validateBook } from './schema'

type Purpose=Header['purpose']
export type Key={ key:CryptoKey, salt:string, purpose:Purpose }
export const readHeader=(input: Uint8Array)=>split(input).header
export function checkPassword(password:string) {
  const normalized=password.normalize('NFC')
  const size=Array.from(normalized).length
  ensure(size>=15 && size<=128 && normalized.trim().length>0,'INVALID_PASSWORD')
  return normalized
}
async function derive(password:string,salt:string,purpose:Purpose):Promise<Key> {
  const material=encoder.encode(checkPassword(password))
  try {
    const base=await crypto.subtle.importKey('raw',material,'PBKDF2',false,['deriveKey'])
    const key=await crypto.subtle.deriveKey({
      name:'PBKDF2',hash:'SHA-256',iterations:WORK,salt:raw(salt),
    },base,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
    return { key,salt,purpose }
  }finally{material.fill(0)}
}
export const createKey=(password:string,purpose:Purpose)=>derive(password,b64(bytes(16)),purpose)
export function keyFor(password:string,input:Uint8Array,purpose:Purpose) {
  const head=readHeader(input)
  ensure(head.purpose===purpose,purpose==='local'?'INVALID_BOOK':'INVALID_BACKUP')
  return derive(password,head.salt,purpose)
}
const archiveSchema=z.strictObject({exportedAt:instant,book:z.unknown()})
export async function seal(book:Book, access:Key,exportedAt=new Date().toISOString()) {
  const head:Header={
    format:'local-ledger',version:1,purpose:access.purpose,kdf:'PBKDF2-SHA256',iterations:WORK,
    cipher:'AES-256-GCM',iv:b64(bytes(12)),salt:access.salt,
    ...(access.purpose==='local'?{revision:book.revision}:{}),
  }
  const aad=encoder.encode(JSON.stringify(head))
  const clear=encoder.encode(JSON.stringify(access.purpose==='local'?book:{exportedAt,book}))
  try {
    ensure(clear.length+aad.length+17<=MAX_BYTES,'FILE_TOO_LARGE')
    // The omitted local revision is larger than the archive wrapper, even at sequence zero.
    if(access.purpose==='local'){
      const outer=JSON.stringify({...head,purpose:'backup',revision:undefined}).length
      const extra=JSON.stringify({exportedAt,book:null}).length-4
      ensure(clear.length+outer+extra+17<=MAX_BYTES,'FILE_TOO_LARGE')
    }
    const encrypted=await crypto.subtle.encrypt({
      name:'AES-GCM',iv:raw(head.iv),additionalData:aad,tagLength:128,
    },access.key,clear)
    const result=new Uint8Array(aad.length+1+encrypted.byteLength)
    result.set(aad)
    result[aad.length]=10
    result.set(new Uint8Array(encrypted),aad.length+1)
    return result
  }finally{clear.fill(0)}
}
export async function openEnvelope(input:Uint8Array, access:Key){
  const code=access.purpose==='local'?'INVALID_BOOK':'INVALID_BACKUP'
  try {
    const {header,aad,body}=split(input)
    ensure(header.purpose===access.purpose && header.salt===access.salt,code)
    const data=new Uint8Array(await crypto.subtle.decrypt({
      name:'AES-GCM',iv:raw(header.iv),additionalData:aad,tagLength:128,
    },access.key,body.slice()))
    try {
      const value:unknown=JSON.parse(decoder.decode(data))
      const archive=access.purpose==='backup'?archiveSchema.parse(value):undefined
      const book=validateBook(archive?archive.book:value)
      if(header.revision)ensure(sameVersion(header.revision,book.revision),code)
      return {book,exportedAt:archive?.exportedAt}
    }finally{data.fill(0)}
  }catch(error){
    if(error instanceof DomainError && (error.code==='UNSUPPORTED_VERSION'||error.code==='FILE_TOO_LARGE')) throw error
    throw new DomainError(code)
  }
}

export async function open(input:Uint8Array,access:Key):Promise<Book>{
  return (await openEnvelope(input,access)).book
}

const receiptSchema=z.strictObject({revision:revisionSchema,checkedAt:instant})
export type Verified=z.infer<typeof receiptSchema>
const receiptTag=(recovery:boolean)=>encoder.encode(recovery?'local-ledger:restore:v1':'local-ledger:verification:v1')
export function keyForRecovery(password:string,salt:string){
  ensure(typeof salt==='string'&&salt.length===24&&raw(salt).length===16,'INVALID_BOOK')
  return derive(password,salt,'local')
}
export async function sealReceipt(record:Verified,access:Key,recovery=false){
  ensure(access.purpose==='local','LOCKED')
  const iv=bytes(12)
  const data=encoder.encode(JSON.stringify(record))
  try{
    const body=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:receiptTag(recovery)},access.key,data)
    return {iv,body}
  }finally{data.fill(0)}
}
export async function openReceipt(raw:unknown,access:Key,recovery=false){
  if(!raw||access.purpose!=='local')return
  const {iv,body}=raw as {iv:Uint8Array<ArrayBuffer>,body:ArrayBuffer}
  if(!(iv instanceof Uint8Array)||iv.length!==12||!(body instanceof ArrayBuffer)||body.byteLength>1024)return
  const data=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:receiptTag(recovery)},access.key,body))
  try{return receiptSchema.parse(JSON.parse(decoder.decode(data)))}
  finally{data.fill(0)}
}
