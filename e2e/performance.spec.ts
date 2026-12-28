import {expect,test} from '@playwright/test'
import {inject} from './harness'
import {heading,unlock} from './steps'
import type {Report} from '../tests/fixtures/book'

declare const fixture:{measure:(secret:string)=>Promise<Report>}
test('K01 K02 kebenaran dan p95 hitungan 90 hari serta penyimpanan terenkripsi',async({page,browser})=>{
  test.setTimeout(360000)
  await page.clock.setFixedTime(new Date('2027-01-11T08:00:00+07:00'))
  const secret=crypto.randomUUID()
  await inject(page,`export {measure} from './tests/fixtures/book'`,true)
  const result=await page.evaluate(s=>fixture.measure(s),secret)
  const {input,reference,actual,expected,storedMatches,archiveMatches,timing}=result
  console.log('Pengukuran sintetis',JSON.stringify({browser:browser.browserType().name(),version:browser.version(),input,...timing}))
  expect(input).toEqual({profiles:2,accounts:10,bills:2000,movements:5000})
  expect(reference).toEqual({personal:250000,business:-400000,first:'2027-01-14',cause:'Pemasok B'})
  expect(actual).toEqual(expected)
  expect(storedMatches).toBe(true)
  expect(archiveMatches).toBe(true)
  expect(timing.runs).toBe(30)
  expect(timing.recalculationP95Ms).toBeLessThanOrEqual(250)
  expect(timing.localSaveP95Ms).toBeLessThanOrEqual(1000)
  await page.goto('/')
  await unlock(page,secret)
  await expect(heading(page,'Ringkasan')).toBeVisible({timeout:60000})
  await expect(page.getByRole('button',{name:'90 hari'})).toHaveAttribute('aria-pressed','true')
  await expect(page.locator('.cash-meta')).toContainText('Rp'+new Intl.NumberFormat('id-ID').format(expected.business.cash))
})
