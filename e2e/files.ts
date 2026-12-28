import {expect,type Page} from '@playwright/test'
import {button,field,heading} from './steps'

export async function download(page:Page,password=crypto.randomUUID() as string){
  await button(page,'Pengaturan').click()
  await page.getByRole('dialog').getByRole('button',{name:'Buat cadangan',exact:true}).click()
  await field(page,'Sandi cadangan').fill(password)
  await field(page,'Ulangi sandi cadangan').fill(password)
  const pending=page.waitForEvent('download')
  await button(page,'Unduh cadangan').click()
  const file=await pending
  expect(file.suggestedFilename()).toBe('cadangan.buku')
  await expect(heading(page,'Berkas dibuat')).toBeVisible()
  const path=await file.path()
  return {path,password}
}
export async function checkFile(page:Page,file:{password:string,path:string}){
  await field(page,'Berkas cadangan').setInputFiles(file.path)
  await expect(heading(page,'Buang perubahan?')).toHaveCount(0)
  await field(page,'Sandi cadangan').fill(file.password)
  await button(page,'Periksa berkas').click()
}
