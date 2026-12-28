import { test,expect } from '@playwright/test'
import {inject} from './harness'

const entry=`
import {newBook} from './src/domain/model'
import {createKey,seal,open,keyFor} from './src/storage/crypto'
import {readSlot,writeActive} from './src/storage/books'
import {commit} from './src/application/commit'
let key,book
export async function init(pass,fresh) {
  if(fresh) {
    book=newBook('personal','Asia/Jakarta')
    key=await createKey(pass,'local')
    await writeActive(null,await seal(book,key))
  }
  const slot=await readSlot()
  key=await keyFor(pass,slot.data,'local')
  book=await open(slot.data,key)
  return {count:book.changes.length,seq:book.revision.sequence,days:book.profiles[0].horizon}
}
export async function change(id,n,cached=false) {
  const r=await commit({operationId:id,expected:book.revision,profileId:'personal',
   command:{kind:'horizon',days:n}},key,()=>true,cached?book:undefined)
  return r.ok?{ok:true,id:r.data.operationId}:r
}
export function before(){return [book.revision.sequence,book.profiles[0].horizon,book.changes.length]}`

declare const fixture:{
  init:(password:string,fresh:boolean)=>Promise<{count:number,seq:number,days:number}>,
  change:(id:string,n:number,cached?:boolean)=>Promise<{ok:boolean,code?:string,id?:string}>
  before:()=>number[]
}

test('K15 gunakan buku terbuka, baca versi saat menulis dan pertahankan salinan awal',async({page,context})=>{
  const other=await context.newPage()
  const secret=crypto.randomUUID()
  await Promise.all([page,other].map(p=>inject(p,entry)))
  await page.evaluate(s=>fixture.init(s,true),secret)
  await other.evaluate(s=>fixture.init(s,false),secret)
  const operation=crypto.randomUUID()
  const result=await page.evaluate(async id=>{
    const original=IDBObjectStore.prototype.get
    const reads:string[]=[]
    try{
      IDBObjectStore.prototype.get=function(key){
        if(key==='active')reads.push(this.transaction.mode)
        return original.call(this,key)
      }
      const response=await fixture.change(id,7,true)
      return {response,reads,previous:fixture.before()}
    }finally{IDBObjectStore.prototype.get=original}
  },operation)
  expect(result.response).toEqual({ok:true,id:operation})
  expect(result.previous).toEqual([0,30,0])
  expect(result.reads).toEqual(['readwrite'])
  expect(await other.evaluate(id=>fixture.change(id,7,true),operation)).toEqual(result.response)
  expect(await other.evaluate(id=>fixture.change(id,90,true),operation)).toMatchObject({ok:false,code:'DUPLICATE_CONFLICT'})
  expect(await other.evaluate(()=>fixture.change(crypto.randomUUID(),90,true))).toMatchObject({ok:false,code:'STALE_REVISION'})
  await inject(page,entry)
  expect(await page.evaluate(s=>fixture.init(s,false),secret)).toEqual({count:1,seq:1,days:7})
})

test('K15 satu tindakan utuh dan tab lama tidak menimpa buku',async({page,context})=>{
  const other=await context.newPage()
  const secret=crypto.randomUUID()
  await Promise.all([page,other].map(p=>inject(p,entry)))
  await page.evaluate(s=>fixture.init(s,true),secret)
  await other.evaluate(s=>fixture.init(s,false),secret)
  const operation=crypto.randomUUID()
  const first=await page.evaluate(id=>fixture.change(id,7),operation)
  expect(first).toEqual({ok:true,id:operation})
  expect(await other.evaluate(id=>fixture.change(id,7),operation)).toEqual(first)
  expect(await other.evaluate(id=>fixture.change(id,90),operation)).toMatchObject({ok:false,code:'DUPLICATE_CONFLICT'})
  expect(await other.evaluate(()=>fixture.change(crypto.randomUUID(),90))).toMatchObject({ok:false,code:'STALE_REVISION'})
  await inject(page,entry)
  expect(await page.evaluate(s=>fixture.init(s,false),secret)).toEqual({count:1,seq:1,days:7})
})
test('S06 kuota habis tidak menciptakan bukti simpan palsu',async({page})=>{
  await inject(page,entry)
  const secret=crypto.randomUUID()
  await page.evaluate(s=>fixture.init(s,true),secret)
  const result=await page.evaluate(async()=>{
    const put=IDBObjectStore.prototype.put
    try{
      IDBObjectStore.prototype.put=()=>{throw new DOMException('','QuotaExceededError')}
      return await fixture.change(crypto.randomUUID(),90)
    }finally{IDBObjectStore.prototype.put=put}
  })
  expect(result).toMatchObject({ok:false,code:'QUOTA_EXCEEDED'})
  expect(await page.evaluate(s=>fixture.init(s,false),secret)).toEqual({count:0,seq:0,days:30})
})
