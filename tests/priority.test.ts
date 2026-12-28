import {test,expect} from 'vitest'
import {base,query,bill} from './scenarios'
import {saveAccount,available} from '../src/domain/accounts'
import {compare,saveOrder} from '../src/domain/priority'
import {observe} from '../src/domain/reconciliation'
import {validateBook} from '../src/storage/schema'

test('K08 ubah urutan tanpa memindahkan uang. Tolak urutan lama setelah kebutuhan berubah',()=>{
  const book=base(2000000)
  const a=bill(book,'A',1500000,2)
  const b=bill(book,'B',900000,3,'high')
  b.impactNote='Kiriman tertahan'
  const chosen=[b.id,a.id]
  const c=compare(book,query,chosen)
  expect(c.dated!.firstGap).toMatchObject({day:'2027-01-14',amount:400000})
  expect(c.suggested!.firstGap).toMatchObject({day:'2027-01-13',amount:400000})
  expect(c.suggested!.items.map(r=>r.cover)).toEqual([900000,1100000])
  expect(c.suggested!.items[0].reason).toContain('Kiriman tertahan')
  expect(c.custom!.items.map(i=>i.need.key)).toEqual(chosen)
  const input={horizon:query.horizon,basis:c.basis,orderedKeys:chosen}
  saveOrder(book,input,query.today)
  expect(compare(validateBook(book),query).custom!.items[0].need.key).toBe(b.id)
  expect(available(book)).toBe(2000000)
  expect(book.movements).toHaveLength(0)
  expect(()=>saveOrder(book,{...input,orderedKeys:[a.id,a.id]},query.today)).toThrow('STALE_ORDER')
  a.amount++
  expect(()=>saveOrder(book,input,query.today)).toThrow('STALE_ORDER')
  expect(compare(book,query).stale).toBe(true)
  expect(compare(book,query).custom).toBeNull()
})
test('alokasi tidak melebihi kas atau sumber, tunggakan tertua tetap lebih dahulu',()=>{
  const book=base(1000000)
  const b=saveAccount(book,{label:'B',balance:100000,shares:[{profileId:'business',amount:100000}]})
  const old=bill(book,'Tunggakan',200000,-2)
  bill(book,'Autodebet',600000,1,'high',b.id)
  bill(book,'Lain',1200000,0)
  const c=compare(book,query)
  expect(c.suggested!.items[0].need.key).toBe(old.id)
  for(const sim of [c.dated!,c.suggested!]){
    expect(sim.items.reduce((n,r)=>n+r.cover,0)).toBeLessThanOrEqual(1100000)
    expect(sim.items.find(i=>i.need.sourceId)!.cover).toBeLessThanOrEqual(100000)
  }
  observe(book,b.id,99000)
  expect(compare(book,query).suggested).toBeNull()
  expect(()=>saveOrder(book,{horizon:7,basis:c.basis,orderedKeys:c.dated!.items.map(i=>i.need.key)},query.today)).toThrow('RECONCILIATION_REQUIRED')
})
