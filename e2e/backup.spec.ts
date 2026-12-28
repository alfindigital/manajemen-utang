import {test,expect} from '@playwright/test'
import {start,setupCash,addBill,button,heading,unlock} from './steps'
import {download,checkFile} from './files'

test('S02 pemeriksaan ulang hanya berlaku untuk berkas benar dan versi yang cocok',async({page})=>{
  const secret=await start(page,'Usaha')
  await setupCash(page,2000000)
  await addBill(page,'Pemasok A',900000,1)
  await button(page,'Lanjut').click()
  await expect(heading(page,'Ringkasan')).toBeVisible()
  const file=await download(page)
  await button(page,'Periksa cadangan').click()
  await checkFile(page,{...file,password:crypto.randomUUID()})
  await expect(page.getByRole('alert')).toContainText('Cadangan belum bisa dibuka')
  await expect(page.getByRole('dialog')).not.toContainText('Rp900.000')
  await checkFile(page,file)
  await expect(heading(page,'Cadangan diperiksa')).toBeVisible()
  await expect(page.getByRole('dialog')).toContainText('Isi cadangan sesuai')
  await expect(page.getByRole('dialog')).toContainText('Rp900.000')
  await button(page,'Selesai').click()
  await page.reload()
  await unlock(page,secret)
  await expect(heading(page,'Ringkasan')).toBeVisible()
  await button(page,'Pengaturan').click()
  await expect(page.getByRole('dialog')).toContainText('Cadangan diperiksa')
  await button(page,'Tutup').click()
  await button(page,'7 hari').click()
  await expect(page.getByText('Ada perubahan sejak pemeriksaan itu.')).toBeVisible()
})

test('Berkas sah tetap terlihat saat penanda pemeriksaan gagal tersimpan',async({page})=>{
  const local=await start(page)
  await setupCash(page,2000000)
  await addBill(page,'Pasar',900000,1)
  await button(page,'Lanjut').click()
  await expect(heading(page,'Ringkasan')).toBeVisible()
  const file=await download(page)
  await page.evaluate(()=>{
    const original=IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put=function(value,key){
      if(key==='verified')throw new DOMException('Penuh','QuotaExceededError')
      return original.call(this,value,key)
    }
  })
  await button(page,'Periksa cadangan').click()
  await checkFile(page,file)
  await expect(heading(page,'Cadangan diperiksa')).toBeVisible()
  const panel=page.getByRole('dialog')
  await expect(panel).toContainText('Isi cadangan sesuai')
  await expect(panel).toContainText('Rp900.000')
  await expect(panel).toContainText('Rp2.000.000')
  await expect(panel.getByRole('alert')).toContainText('Penanda pemeriksaan belum tersimpan')
  await button(page,'Selesai').click()
  await page.reload()
  await unlock(page,local)
  await expect(page.locator('.cash-meta')).toContainText('Rp2.000.000')
  await expect(page.getByText(/Belum ada cadangan yang diperiksa/)).toBeVisible()
})
