import {test,expect,type Page} from '@playwright/test'
import {start,setupCash,button,field,addBill,unlock,heading} from './steps'
import {download,checkFile} from './files'
import {isolatedOrigin} from './origin'

async function ready(page:Page){
  await expect(page.getByText('Siap dipakai luring',{exact:true})).toBeVisible({timeout:24000})
  expect(await page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true)
}

test('S07 S02 setelah persiapan, buka ulang luring, bayar, kunci dan baca cadangan',async({page,context})=>{
  test.setTimeout(120000)
  const origin=await isolatedOrigin(page)
  const secret=await start(page,'Pribadi',undefined,origin.url)
  const marker='Data-luring-'+crypto.randomUUID().slice(0,9)
  await setupCash(page,1000000)
  await addBill(page,marker,900000,1)
  await button(page,'Lanjut').click()
  await button(page,'Pengaturan').click()
  await ready(page)
  await button(page,'Tutup').click()
  await origin.disconnect()
  try{
    const response=await page.reload()
    expect(response?.ok()).toBe(true)
    await expect(heading(page,'Buka buku')).toBeVisible()
    await unlock(page,secret)
    await button(page,'Catatan').click()
    await page.getByRole('button',{name:new RegExp(marker)}).click()
    await button(page,'Catat pembayaran').click()
    await field(page,'Nominal dibayar').fill('500000')
    await button(page,'Tinjau transaksi').click()
    await button(page,'Konfirmasi pencatatan').click()
    await expect(page.getByRole('status')).toContainText('Pembayaran tercatat')
    await button(page,'Kunci sekarang').click()
    await unlock(page,secret)
    const file=await download(page)
    await button(page,'Periksa cadangan').click()
    await checkFile(page,file)
    await expect(heading(page,'Cadangan diperiksa')).toBeVisible()
    await expect(page.getByRole('dialog')).toContainText('Rp400.000')
    await button(page,'Selesai').click()
    await button(page,'Pengaturan').click()
    await button(page,'Pulihkan cadangan').click()
    await checkFile(page,file)
    await button(page,'Ganti seluruh catatan di perangkat ini').click()
    await expect(heading(page,'Buku dipulihkan')).toBeVisible()
    await expect(page.getByRole('dialog')).toContainText('1 tagihan · 1 transaksi')
    const cached=await page.evaluate(async({marker,secret})=>{
      const keys=await caches.keys()
      const entries=[]
      for(const key of keys){
        const cache=await caches.open(key)
        for(const request of await cache.keys()){
          const content=await (await cache.match(request))!.text()
          const url=new URL(request.url)
          entries.push({
            path:url.pathname,private:[marker,secret].some(s=>content.includes(s)||request.url.includes(s)),
            same:url.origin===location.origin&&!url.search,
          })
        }
      }
      return {keys,entries}
    },{marker,secret})
    expect(cached.keys).toHaveLength(1)
    expect(cached.keys[0]).toMatch(/^buku-static-[0-9a-f]{16}$/)
    expect(cached.entries.length).toBeGreaterThanOrEqual(6)
    for(const item of cached.entries){
      expect(item.private).toBe(false)
      expect(item.same).toBe(true)
      expect(item.path).toMatch(/^\/(index\.html|manifest\.webmanifest|icons\/[\w.-]+\.(png|svg)|assets\/[\w.-]+\.(js|css|woff2))$/)
    }
  }finally{await context.setOffline(false)}
})
test('S07 persiapan terputus tidak diakui, koneksi kembali dapat melanjutkan',async({page,context})=>{
  test.setTimeout(80000)
  await page.addInitScript(()=>{
    const register=ServiceWorkerContainer.prototype.register
    ServiceWorkerContainer.prototype.register=async function(...args){
      if(!document.documentElement.hasAttribute('data-resume')){
        document.documentElement.setAttribute('data-started','')
        await new Promise<void>(resolve=>addEventListener('start-attempt',()=>resolve(),{once:true}))
      }
      return register.apply(this,args)
    }
  })
  const origin=await isolatedOrigin(page)
  await page.goto(origin.url)
  await expect(page.locator('html')).toHaveAttribute('data-started','')
  await context.setOffline(true)
  await page.evaluate(()=>{
    document.documentElement.setAttribute('data-resume','')
    dispatchEvent(new Event('start-attempt'))
  })
  await expect(page.getByText('Belum siap luring',{exact:true})).toBeVisible()
  await expect(page.getByText('Siap dipakai luring',{exact:true})).toHaveCount(0)
  await context.setOffline(false)
  await ready(page)
  await origin.disconnect()
  try{await page.reload();await expect(button(page,'Mulai baru')).toBeVisible()}
  finally{await context.setOffline(false)}
})
test('Manifest, ikon dan perlindungan halaman produksi',async({page})=>{
  const response=await page.goto('/')
  const policy=response!.headers()['content-security-policy']
  expect(policy).toContain("frame-ancestors 'none'")
  expect(policy).toContain("script-src 'self'")
  expect(policy).not.toContain('unsafe-inline')
  await expect(page.locator('link[rel=manifest]')).toHaveAttribute('href','/manifest.webmanifest')
  const info=await page.evaluate(async()=>{
    const manifest=await (await fetch('/manifest.webmanifest')).json()
    const sizes=await Promise.all(manifest.icons.map(async({src}:{src:string})=>{
      const img=new Image()
      img.src=src
      await img.decode()
      return [img.naturalWidth,img.naturalHeight]
    }))
    return {sizes,mode:manifest.display,start:manifest.start_url}
  })
  expect(info).toMatchObject({mode:'standalone',start:'/'})
  expect(info.sizes).toEqual(expect.arrayContaining([[192,192],[512,512]]))
})

test('Pembaruan menunggu formulir dan tidak mengganti tab lain',async({page,context})=>{
  test.setTimeout(90000)
  const origin=await isolatedOrigin(page)
  await page.goto(origin.url)
  await ready(page)
  await button(page,'Mulai baru').click()
  await button(page,'Lanjut').click()
  const input=field(page,'Sandi lokal')
  await input.fill('belum dimasukkan')
  const another=await context.newPage()
  await another.goto(origin.url)
  await ready(another)
  origin.offerUpdate()
  await another.evaluate(async()=>{await (await navigator.serviceWorker.ready).update()})
  const update=button(another,'Perbarui dan muat ulang')
  await expect(update).toBeVisible()
  await update.click()
  await expect(another.getByText(/tutup tab aplikasi lainnya/)).toBeVisible()
  await expect(input).toHaveValue('belum dimasukkan')
  await expect(button(page,'Perbarui dan muat ulang')).toHaveCount(0)
  await another.close()
  await button(page,'Kembali').click()
  await button(page,'Kembali').click()
  await button(page,'Perbarui dan muat ulang').click()
  await expect(page.locator('details')).toContainText('1234567890abcdef',{timeout:20000})
  await ready(page)
})
test('Jika aset hilang, batalkan status luring sampai diperbaiki',async({page})=>{
  await page.goto('/')
  await ready(page)
  await page.evaluate(async()=>{
    const cache=await caches.open((await caches.keys())[0])
    await cache.delete('/icons/icon-512.png')
    window.dispatchEvent(new Event('focus'))
  })
  await expect(page.getByText('Belum siap luring',{exact:true})).toBeVisible()
  await page.getByText('Pasang di HP atau laptop').click()
  await button(page,'Siapkan lagi saat daring').click()
  await ready(page)
})
