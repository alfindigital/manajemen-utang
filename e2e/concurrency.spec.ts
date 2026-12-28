import {test,expect,type Page} from '@playwright/test'
import {button,field,heading,unlock} from './steps'
import {inject} from './harness'

// An independent writer with no broadcast channel to the UI. This makes the race
// reproducible without timing sleeps or relying on the OS to schedule two clicks.
declare const fixture:{
  prepare:(local:string,pass:string,empty:boolean)=>Promise<number[]>
  advance:(empty:boolean)=>Promise<void>
}
async function tabs(page:Page,empty=false){
  const writer=await page.context().newPage()
  await inject(writer,`
    import {base} from './tests/scenarios'
    import {uid} from './src/domain/model'
    import {createKey,seal} from './src/storage/crypto'
    import {writeActive} from './src/storage/books'
    import {commit} from './src/application/commit'
    import {exportBackup} from './src/application/backup'
    const book=base(2000000)
    let key
    export async function prepare(local,pass,empty){
      key=await createKey(local,'local')
      if(!empty)await writeActive(null,await seal(book,key))
      return Array.from((await exportBackup(book,pass)).bytes)
    }
    export async function advance(empty){
      if(empty)return writeActive(null,await seal(book,key))
      const result=await commit({profileId:'business',expected:book.revision,operationId:uid(),
        command:{kind:'recordCash',input:{kind:'out',accountId:book.accounts[0].id,
        amount:400000,happenedOn:'2025-01-10',label:'Belanja'}}},key,()=>true)
      if(!result.ok)throw Error(result.code)
    }
  `)
  const local=crypto.randomUUID(),pass=crypto.randomUUID()
  const bytes=await writer.evaluate(({local,pass,empty})=>fixture.prepare(local,pass,empty),{local,pass,empty})
  await page.bringToFront()
  await page.goto('/')
  async function advance(){
    await writer.evaluate(empty=>fixture.advance(empty),empty)
  }
  return {local,pass,advance,file:{name:'contoh.buku',mimeType:'application/octet-stream',buffer:Buffer.from(bytes)}}
}

declare const gate:{waiting:boolean,release:()=>void}
async function pauseOnce(page:Page,method:'decrypt'|'encrypt'){
  await page.evaluate(method=>{
    const subtle=crypto.subtle
    const holder={waiting:false,release:()=>{}}
    const wait=new Promise<void>(done=>holder.release=done)
    Object.assign(globalThis,{gate:holder})
    const original=subtle[method].bind(subtle)
    Object.defineProperty(subtle,method,{configurable:true,value:async(...args:Parameters<typeof original>)=>{
      const bytes=await Reflect.apply(original,subtle,args)
      Reflect.deleteProperty(subtle,method)
      holder.waiting=true
      await wait
      return bytes
    }})
  },method)
  return async(advance:()=>Promise<void>)=>{
    await page.waitForFunction(()=>gate.waiting)
    try{await advance()}finally{await page.evaluate(()=>gate.release())}
  }
}
test('Versi berubah ketika sandi diperiksa, buka lagi untuk melihat saldo terbaru',async({page})=>{
  const {local,advance}=await tabs(page)
  const interleave=await pauseOnce(page,'decrypt')
  await unlock(page,local)
  await interleave(advance)
  await expect(page.getByRole('alert')).toContainText('tab lain')
  await expect(page.locator('.cash-meta')).toHaveCount(0)
  await unlock(page,local)
  await expect(page.locator('.cash-meta')).toContainText('Rp1.600.000')
})
test('Versi berubah ketika ekspor disiapkan, unduhan lama tidak dimulai',async({page})=>{
  const {local,pass,advance}=await tabs(page)
  await unlock(page,local)
  await expect(heading(page,'Ringkasan')).toBeVisible()
  await button(page,'Buat cadangan').click()
  await field(page,'Sandi cadangan').fill(pass)
  await field(page,'Ulangi sandi cadangan').fill(pass)
  const downloads:string[]=[]
  page.on('download',d=>downloads.push(d.suggestedFilename()))
  const interleave=await pauseOnce(page,'encrypt')
  await button(page,'Unduh cadangan').click()
  await interleave(advance)
  await expect(page.getByRole('dialog')).toContainText('tab lain')
  expect(downloads).toEqual([])
  await expect(heading(page,'Berkas dibuat')).toHaveCount(0)
})
for(const empty of [false,true])test('Versi berubah ketika cadangan dibuka pada tujuan '+(empty?'kosong':'berisi'),async({page})=>{
  const {local,pass,file,advance}=await tabs(page,empty)
  if(!empty){
    await unlock(page,local)
    await button(page,'Pengaturan').click()
  }
  await button(page,'Pulihkan cadangan').click()
  await field(page,'Berkas cadangan').setInputFiles(file)
  await field(page,'Sandi cadangan').fill(pass)
  const interleave=await pauseOnce(page,'decrypt')
  await button(page,'Periksa berkas').click()
  await interleave(advance)
  await expect(page.getByRole('alert').filter({hasText:'tab lain'}).first()).toBeVisible()
  await expect(heading(page,'Tinjau pemulihan')).toHaveCount(0)
  await page.reload()
  await unlock(page,local)
  await expect(page.locator('.cash-meta')).toContainText(empty?'Rp2.000.000':'Rp1.600.000')
})
