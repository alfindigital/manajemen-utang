import {type Book} from '../domain/model'
import {ensure} from '../domain/errors'
import {createKey,seal,keyFor,openEnvelope} from './crypto'
import {MAX_BYTES,HEADER_LIMIT,split} from './envelope'
import {validateBook} from './schema'

export async function encodeBackup(input:Book,password:string){
  const book=validateBook(input)
  const exportedAt=new Date().toISOString()
  const key=await createKey(password,'backup')
  const bytes=await seal(book,key,exportedAt)
  return {name:'cadangan.buku',exportedAt,bytes}
}
export async function readBackup(file:Blob,password:string){
  ensure(file.size<=MAX_BYTES,'FILE_TOO_LARGE')
  const start=new Uint8Array(await file.slice(0,HEADER_LIMIT).arrayBuffer())
  ensure(split(start,true).header.purpose==='backup','INVALID_BACKUP')
  const data=new Uint8Array(await file.arrayBuffer())
  ensure(data.length===file.size,'INVALID_BACKUP')
  const result=await openEnvelope(data,await keyFor(password,data,'backup'))
  const {book,exportedAt}=result
  ensure(exportedAt,'INVALID_BACKUP')
  return {book,exportedAt}
}
