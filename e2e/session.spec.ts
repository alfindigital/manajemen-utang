import {test,expect} from '@playwright/test'
import {start,unlock,button,heading} from './steps'

test('S01 isi buku tidak muncul saat terkunci atau sandi salah',async({page,context})=>{
  const secret=await start(page,'Usaha')
  await expect(button(page,'Usaha')).toBeVisible()
  const other=await context.newPage()
  await other.goto('/')
  await expect(heading(other,'Buka buku')).toBeVisible()
  await expect(other.getByText('Usaha',{exact:true})).toHaveCount(0)
  await button(page,'Kunci sekarang').click()
  await expect(heading(page,'Buka buku')).toBeVisible()
  await page.reload()
  await unlock(page,crypto.randomUUID())
  await expect(page.getByRole('alert')).toContainText('Periksa sandi')
  await expect(button(page,'Mulai baru')).toHaveCount(0)
  await expect(button(page,'Usaha')).toHaveCount(0)
  await unlock(page,secret)
  await expect(heading(page,'Saldo rekening')).toBeVisible()
  await expect(button(page,'Usaha')).toBeVisible()
})
test('simpan dilarang jika penyimpanan tidak tersedia',async({page})=>{
  await page.addInitScript(()=>{Object.defineProperty(window,'indexedDB',{get(){throw new Error()}})})
  await page.goto('/')
  await expect(page.getByRole('alert')).toContainText('Penyimpanan')
  await expect(button(page,'Mulai baru')).toHaveCount(0)
})
