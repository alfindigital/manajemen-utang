import {test,expect} from 'vitest'
import {base,bill,query} from './scenarios'
import {newProfile} from '../src/domain/model'
import {saveAccount} from '../src/domain/accounts'
import {compare,saveOrder} from '../src/domain/priority'
import {settle} from '../src/domain/settlement'
import {sendTransfer} from '../src/domain/transfers'
import {observe} from '../src/domain/reconciliation'
import {exportBackup,inspectBackup} from '../src/application/backup'
import {readHeader,createKey,seal} from '../src/storage/crypto'
import {MAX_BYTES} from '../src/storage/envelope'

const marker='Sampel-pribadi-'+crypto.randomUUID()
function fixture(){
  const book=base(2_000_000)
  book.profiles.push(newProfile('personal'))
  const a=book.accounts[0]
  a.balance=3_000_000
  a.shares.push({profileId:'personal',amount:1_000_000})
  const b=saveAccount(book,{balance:0,label:'Tujuan',shares:[{profileId:'business',amount:0}]})
  const x=bill(book,marker,500000,1),y=bill(book,'Kedua',300000,2)
  settle(book,{accountId:a.id,amount:100000,happenedOn:query.today,target:x.id},query.today)
  const c=compare(book,query)
  saveOrder(book,{horizon:query.horizon,basis:c.basis,orderedKeys:[y.id,x.id]},query.today)
  sendTransfer(book,{amount:50000,fromId:a.id,toId:b.id,sentOn:query.today},query.today)
  observe(book,a.id,2_800_000)
  return book
}
test('K14 S02 S03 satu cadangan privat memuat pembagian, riwayat, kiriman, urutan dan pemeriksaan tertunda',async()=>{
  const book=fixture(),before=structuredClone(book),password=crypto.randomUUID()
  const file=await exportBackup(book,password)
  const text=new TextDecoder().decode(file.bytes)
  for(const label of [marker,book.bookId,book.revision.epoch,book.updatedAt,file.exportedAt,password,'business']){
    expect(text).not.toContain(label)
    expect(file.name).not.toContain(label)
  }
  const again=await exportBackup(book,password)
  expect(readHeader(file.bytes).salt).not.toBe(readHeader(again.bytes).salt)
  const result=await inspectBackup(new Blob([file.bytes]),password)
  expect(result.ok).toBe(true)
  if(!result.ok)throw Error(result.code)
  expect(result.summary).toMatchObject({profileCount:2,exportedAt:file.exportedAt})
  expect(result.summary.profiles[0]).toMatchObject({debt:700000,billCount:2,lastPayment:{amount:100000},allocation:1850000})
  expect(result.summary.profiles[1]).toMatchObject({debt:0,allocation:1000000})
  expect(result.book).toEqual(before)
  expect(book).toEqual(before)
  const wrong=await inspectBackup(new Blob([file.bytes]),crypto.randomUUID())
  expect(wrong).toEqual({ok:false,code:'INVALID_BACKUP'})
},30000)
test('S04 tolak ukuran dan parameter asing sebelum membaca isi serta tolak relasi salah setelah autentikasi',async()=>{
  const book=fixture(),password=crypto.randomUUID()
  const file=await exportBackup(book,password)
  const damaged=file.bytes.slice()
  damaged[damaged.length-2]^=1
  const fake=(prefix:string,size:number)=>new class extends Blob{
    get size(){return size}
    arrayBuffer():Promise<ArrayBuffer>{throw Error('Tidak boleh memuat isi')}
  }([prefix])
  expect(await inspectBackup(fake('',MAX_BYTES+1),password)).toEqual({ok:false,code:'FILE_TOO_LARGE'})
  const head=readHeader(file.bytes)
  const version=JSON.stringify({...head,version:100})+'\n'
  expect(await inspectBackup(fake(version,10000),password)).toEqual({ok:false,code:'UNSUPPORTED_VERSION'})
  const invalid=JSON.stringify({...head,iterations:1000000000})+'\n'
  expect(await inspectBackup(fake(invalid,10000),password)).toEqual({ok:false,code:'INVALID_BACKUP'})
  book.movements[0].profileId='personal'
  const inconsistent=await seal(book,await createKey(password,'backup'))
  for(const data of [damaged,damaged.slice(0,350),inconsistent]){
    expect(await inspectBackup(new Blob([data]),password)).toEqual({ok:false,code:'INVALID_BACKUP'})
  }
},30000)

test('ringkasan cadangan memilih tanggal pembayaran terbaru walaupun dicatat mundur',async()=>{
  const book=base(1000000)
  const b=bill(book,'Meja',500000,0)
  for(const [happenedOn,amount] of [['2027-02-28',230000],['2027-02-01',120000]] as const){
    settle(book,{target:b.id,accountId:book.accounts[0].id,amount,happenedOn},'2027-02-28')
  }
  const password=crypto.randomUUID(),file=await exportBackup(book,password)
  const result=await inspectBackup(new Blob([file.bytes]),password)
  if(!result.ok)throw Error(result.code)
  const profile=result.summary.profiles[0]
  expect(profile.lastPayment).toMatchObject({amount:230000,happenedOn:'2027-02-28'})
  expect(profile.lastMovement).toEqual(profile.lastPayment)
  expect(result.book.movements.map(m=>m.amount)).toEqual([230000,120000])
},30000)
