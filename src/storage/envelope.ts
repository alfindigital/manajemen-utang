import { z } from 'zod'
import { revisionSchema } from '../domain/model'
import { ensure, DomainError } from '../domain/errors'

export const MAX_BYTES=32*1024*1024
export const HEADER_LIMIT=4096
export const WORK=600000
export const headerSchema=z.strictObject({
  format:z.literal('local-ledger'), version:z.literal(1),
  purpose:z.enum(['local','backup']), kdf:z.literal('PBKDF2-SHA256'),
  iterations:z.literal(WORK), salt:z.base64().length(24), cipher:z.literal('AES-256-GCM'),
  iv:z.base64().length(16), revision:revisionSchema.optional(),
})
export type Header=z.infer<typeof headerSchema>
export const bytes=(size:number)=>crypto.getRandomValues(new Uint8Array(size))
export const b64=(data:Uint8Array)=>btoa(String.fromCharCode(...data))
export const raw=(text:string)=>Uint8Array.from(atob(text),x=>x.charCodeAt(0))
export const encoder=new TextEncoder()
export const decoder=new TextDecoder('utf-8',{fatal:true})

export function split(input:Uint8Array, prefix=false) {
  ensure(input.length<=MAX_BYTES,'FILE_TOO_LARGE')
  const end=input.subarray(0,HEADER_LIMIT).indexOf(10)
  ensure(end>0 && (prefix || input.length>end+17),'INVALID_BACKUP')
  const aad=input.slice(0,end)
  try{
    const value=JSON.parse(decoder.decode(aad))
    if(value?.format==='local-ledger' && value.version!==1) throw new DomainError('UNSUPPORTED_VERSION')
    const header=headerSchema.parse(value)
    ensure(raw(header.salt).length===16 && raw(header.iv).length===12,'INVALID_BACKUP')
    ensure((header.purpose==='local')===!!header.revision,'INVALID_BACKUP')
    return {header,aad,body:input.subarray(end+1)}
  }catch(e){
    if(e instanceof DomainError)throw e
    throw new DomainError('INVALID_BACKUP')
  }
}
