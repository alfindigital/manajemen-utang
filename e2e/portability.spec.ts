import {expect,test} from '@playwright/test'
import {inject} from './harness'
import {button,field,heading,unlock} from './steps'
import {checkFile,download} from './files'

declare const fixture:typeof import('../tests/fixtures/portability')
const moduleSource=`export {prepareSource,readContents} from './tests/fixtures/portability'`
const monday=new Date('2027-01-11T08:00:00+07:00')

test('M4 cadangan dua profil melintasi mesin peramban tanpa kehilangan riwayat atau urutan',async({page,playwright,browserName,baseURL})=>{
  test.setTimeout(180000)
  await page.clock.setFixedTime(monday)
  const sourceSecret=crypto.randomUUID()
  await inject(page,moduleSource)
  const before=await page.evaluate(key=>fixture.prepareSource(key),sourceSecret)
  await page.goto('/')
  await unlock(page,sourceSecret)
  await expect(heading(page,'Saldo perlu dicocokkan')).toBeVisible()
  const file=await download(page,'é-'+crypto.randomUUID())
  const other=await (browserName==='chromium'?playwright.webkit:playwright.chromium).launch()
  try{
    const target=await other.newPage({baseURL,timezoneId:'Asia/Jakarta',locale:'id-ID',viewport:{width:1366,height:900}})
    await target.clock.setFixedTime(monday)
    await target.goto('/')
    await button(target,'Pulihkan cadangan').click()
    await checkFile(target,{path:file.path,password:file.password.normalize('NFD')})
    await expect(heading(target,'Tinjau pemulihan')).toBeVisible()
    const summary=target.locator('.book-review')
    for(const text of ['Pribadi','Usaha','Rp1.000.000','Rp1.870.000','Rp720.000','2 tagihan · 4 transaksi']){
      await expect(summary).toContainText(text)
    }
    const key=crypto.randomUUID()
    await field(target,'Sandi lokal baru').fill(key)
    await field(target,'Ulangi sandi lokal baru').fill(key)
    await button(target,'Pulihkan buku').click()
    await button(target,'Buka catatan').click()
    await target.reload()
    await unlock(target,key)
    await expect(heading(target,'Saldo perlu dicocokkan')).toBeVisible()
    await inject(target,moduleSource)
    const after=await target.evaluate(k=>fixture.readContents(k),key)
    expect(after.epoch).not.toEqual(before.epoch)
    expect(after.body===before.body).toBe(true)
    await inject(page,moduleSource)
    const unchanged=await page.evaluate(k=>fixture.readContents(k),sourceSecret)
    expect(unchanged.epoch===before.epoch&&unchanged.body===before.body).toBe(true)
  }finally{await other.close()}
})
