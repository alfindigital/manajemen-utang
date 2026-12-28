import {test,expect,type Page} from '@playwright/test'
import {start,setupCash,addBill,button,field,heading,unlock} from './steps'
import {download,checkFile} from './files'
import {inject} from './harness'

async function source(page:Page){
  const secret=await start(page,'Usaha')
  await setupCash(page,2000000)
  await addBill(page,'Pemasok Senin',900000,1)
  await button(page,'Lanjut').click()
  await expect(heading(page,'Ringkasan')).toBeVisible()
  return {secret,...await download(page)}
}
async function fromSettings(page:Page,file:{path:string,password:string}){
  await button(page,'Pengaturan').click()
  await button(page,'Pulihkan cadangan').click()
  await checkFile(page,file)
  await expect(heading(page,'Tinjau pemulihan')).toBeVisible()
}
const replace='Ganti seluruh catatan di perangkat ini'

test('K14 pulihkan ke peramban kosong dengan sandi lokal baru dan ganti ulang tanpa duplikasi',async({page,browser,baseURL})=>{
  test.setTimeout(120000)
  const file=await source(page)
  await button(page,'Tutup').click()
  await button(page,'Catatan').click()
  await page.getByRole('button',{name:/Pemasok Senin/}).click()
  await button(page,'Catat pembayaran').click()
  await field(page,'Nominal dibayar').fill('400000')
  await button(page,'Tinjau transaksi').click()
  await button(page,'Konfirmasi pencatatan').click()
  await expect(page.getByRole('status')).toContainText('Pembayaran tercatat')
  const target=await browser.newPage({baseURL,timezoneId:'Asia/Jakarta',viewport:{width:390,height:844}})
  try{
    await target.goto('/')
    // An isolated storage area covers the empty destination. A real iPhone
    // installation and its Safari-to-icon transition are still a device check.
    await expect(target.getByText('Pemasok Senin')).toHaveCount(0)
    await button(target,'Pulihkan cadangan').click()
    await expect(target.getByText(/ikon.*peramban asal/)).toBeVisible()
    await expect(target.getByText(/Jangan hapus data peramban asal/)).toBeVisible()
    await expect(field(target,'Sandi lokal baru')).toHaveCount(0)
    await checkFile(target,file)
    await expect(heading(target,'Tinjau pemulihan')).toBeVisible()
    await expect(target.getByText('Rp900.000',{exact:true})).toBeVisible()
    const local=crypto.randomUUID()
    await field(target,'Sandi lokal baru').fill(local)
    await field(target,'Ulangi sandi lokal baru').fill(local)
    await button(target,'Pulihkan buku').click()
    await expect(heading(target,'Buku dipulihkan')).toBeVisible()
    await button(target,'Buka catatan').click()
    await target.reload()
    await unlock(target,file.password)
    await expect(target.getByRole('alert')).toBeVisible()
    await unlock(target,local)
    await expect(heading(target,'Ringkasan')).toBeVisible()
    await fromSettings(target,file)
    await button(target,replace).click()
    await expect(heading(target,'Buku dipulihkan')).toBeVisible()
    await expect(target.getByRole('dialog')).toContainText('1 tagihan · 0 transaksi')
    await button(target,'Buka catatan').click()
    await button(target,'Catatan').click()
    await expect(target.getByRole('button',{name:/Pemasok Senin/})).toContainText('Rp900.000')
    await expect(page.getByRole('button',{name:/Pemasok Senin/})).toContainText('Rp500.000')
  }finally{await target.close()}
})

test('K15 K22 sandi cadangan tidak membuka tujuan, perubahan tab lain dan kunci membatalkan penggantian',async({page,context})=>{
  test.setTimeout(120000)
  const file=await source(page)
  await button(page,'Tutup').click()
  await button(page,'Kunci sekarang').click()
  await unlock(page,file.password)
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(button(page,'Pulihkan cadangan')).toHaveCount(0)
  await expect(page.locator('input[type=file]')).toHaveCount(0)
  await expect(page.getByText('Pemasok Senin')).toHaveCount(0)
  await unlock(page,file.secret)
  await fromSettings(page,file)
  await button(page,'Batalkan pemulihan').click()
  await expect(heading(page,'Ringkasan')).toBeVisible()
  await fromSettings(page,file)
  const tab=await context.newPage()
  await tab.goto('/')
  await unlock(tab,file.secret)
  await button(tab,'7 hari').click()
  await expect(button(tab,'7 hari')).toHaveAttribute('aria-pressed','true')
  await page.bringToFront()
  await button(page,replace).click()
  await expect(page.getByRole('alert')).toContainText('tab lain')
  await button(page,'Batalkan pemulihan').click()
  await page.reload()
  await unlock(page,file.secret)
  await expect(button(page,'7 hari')).toHaveAttribute('aria-pressed','true')
  await fromSettings(page,file)
  await tab.bringToFront()
  await button(tab,'Kunci sekarang').click()
  await page.bringToFront()
  await expect(heading(page,'Buka buku')).toBeVisible()
  await expect(page.getByText('Rp900.000')).toHaveCount(0)
  await unlock(page,file.secret)
  await expect(button(page,'7 hari')).toHaveAttribute('aria-pressed','true')
})

const internals=`
import {newBook,newProfile,uid} from './src/domain/model'
import {base,bill,query} from './tests/scenarios'
import {saveAccount} from './src/domain/accounts'
import {saveOrder,compare} from './src/domain/priority'
import {observe,reconcile} from './src/domain/reconciliation'
import {recordCash,settle} from './src/domain/settlement'
import {createKey,seal,open} from './src/storage/crypto'
import {readSlot,writeActive,transaction} from './src/storage/books'
import {inspectBackup,exportBackup} from './src/application/backup'
import {stageRestoration,restoreBackup} from './src/application/restore'
import {detect,unlock,snapshot,restore} from './src/application/session'
export async function run(mode){
  const book=base(2000000)
  book.profiles.push(newProfile('personal'))
  const a=book.accounts[0]
  a.balance+=1000000
  a.shares.push({profileId:'personal',amount:1000000})
  const b=saveAccount(book,{balance:60000,label:'B',shares:[{profileId:'business',amount:60000}]})
  const x=bill(book,'Bahan',500000,1),y=bill(book,'Stok',300000,2)
  settle(book,{accountId:a.id,amount:100000,happenedOn:query.today,target:x.id},query.today)
  saveOrder(book,{horizon:7,basis:compare(book,query).basis,orderedKeys:[y.id,x.id]},query.today)
  const ob=observe(book,b.id,10000)
  recordCash(book,{kind:'in',amount:5000,accountId:a.id,label:'Kembalian',happenedOn:query.today},query.today)
  const password=uid(), archive=await exportBackup(book,password)
  const preview=await inspectBackup(new Blob([archive.bytes]),password)
  if(!preview.ok)throw Error('invalid fixture')
  const local=uid(),access=await createKey(local,'local')
  const before=newBook('personal','Asia/Jakarta')
  await writeActive(null,await seal(before,access))
  await detect()
  let denied=''
  try{await restore(preview,before.revision,true)}catch(e){denied=e.code}
  const input={preview,expected:before.revision,confirmed:true}
  if(mode==='full'){
    const original=IDBObjectStore.prototype.put
    let rejected
    try{
      IDBObjectStore.prototype.put=function(value,k){
        if(k==='active')throw new DOMException('mock','QuotaExceededError')
        return original.call(this,value,k)
      }
      await restoreBackup(input,access,()=>true)
    }catch(e){rejected=e.code}
    finally{IDBObjectStore.prototype.put=original}
    const slot=await readSlot()
    const same=(await open(slot.data,access)).bookId===before.bookId
    const removed=await transaction('readonly',(store,done)=>{
      const q=store.get('recovery')
      q.onsuccess=()=>done(!q.result)
    })
    return {rejected,same,removed}
  }
  if(mode==='complete'){
    const restored=await restoreBackup(input,access,()=>true)
    const same=JSON.stringify({...restored.book,revision:preview.book.revision})===JSON.stringify(preview.book)
    const fresh=restored.book.revision.epoch!==book.revision.epoch&&restored.book.revision.epoch!==before.revision.epoch
    const confirmed=await readSlot()
    const loaded=await open(confirmed.data,access)
    const blocked=compare(loaded,query).suggested===null
    reconcile(loaded,{observationId:ob.id,reason:'Biaya',shares:[{profileId:'business',amount:10000}]},query.today)
    return {denied,fresh,same,blocked,healthy:JSON.stringify(loaded.accounts[0])===JSON.stringify(preview.book.accounts[0]),
      resolved:loaded.observations[0].state,count:loaded.movements.length,order:compare(loaded,query).custom.items[0].need.key===y.id}
  }
  await stageRestoration(input,access,()=>true)
  const stored=await readSlot()
  let frozen=false
  try{await writeActive(stored.revision,stored.data)}catch(e){frozen=e.code==='LOCKED'}
  if(mode==='undo'){
    stored.data[stored.data.length-1]^=1
    await transaction('readwrite',(store,done)=>{store.put(stored,'active');done()})
  }
  await detect()
  try{await unlock(uid())}catch{}
  const pending=(await readSlot()).restorePending
  await unlock(local)
  const slot=await readSlot()
  const left=await transaction('readonly',(store,done)=>{
    const query=store.get('recovery')
    query.onsuccess=()=>done(!!query.result)
  })
  const actual=await open(slot.data,access)
  return {denied,frozen,pending,finished:!slot.restorePending&&!left,
    expected:actual.bookId===(mode==='undo'?before:book).bookId,opened:snapshot().status==='open'}
}`
declare const fixture:{run:(mode:string)=>Promise<Record<string,unknown>>}

test('S06 kehabisan ruang saat pergantian mempertahankan buku semula',async({page})=>{
  await inject(page,internals)
  expect(await page.evaluate(()=>fixture.run('full'))).toEqual({rejected:'QUOTA_EXCEEDED',same:true,removed:true})
})

test('S03 K21 K22 pemeriksaan buku lengkap, urutan dan pencocokan setelah pulih',async({page})=>{
  await inject(page,internals)
  expect(await page.evaluate(()=>fixture.run('complete'))).toEqual({
    denied:'LOCKED',fresh:true,same:true,blocked:true,healthy:true,resolved:'resolved',count:2,order:true,
  })
})
for(const mode of ['resume','undo']){
  test(`S05 penulisan tertahan sampai verifikasi selesai setelah aplikasi ditutup · ${mode}`,async({page})=>{
    await inject(page,internals)
    expect(await page.evaluate(m=>fixture.run(m),mode)).toEqual({
      denied:'LOCKED',frozen:true,pending:true,finished:true,expected:true,opened:true,
    })
  })
}
