import {expect,test} from 'vitest'
import {base,bill,query} from './scenarios'
import {saveAccount} from '../src/domain/accounts'
import {observe} from '../src/domain/reconciliation'
import {project} from '../src/domain/projection'
import {sourceGaps} from '../src/domain/sources'

test('K05 rekening B kurang walau total cukup',()=>{
  const book=base(2000000)
  const b=saveAccount(book,{label:'B',balance:100000,shares:[{profileId:'business',amount:100000}]})
  bill(book,'Autodebet',500000,1,'normal',b.id)
  const result=project(book,query)
  expect(result.firstGap).toBeNull()
  expect(result.after).toBe(1600000)
  expect(result.bySource[b.id]).toMatchObject({status:'ready',amount:400000,day:'2027-01-12',need:500000})
  expect(book.accounts[0].balance).toBe(2000000)
  expect(sourceGaps(result.needs,[{accountId:b.id,amount:100000}])[0].amount).toBe(400000)
})
test('K07 rekening sehat tetap dapat menjelaskan kebutuhan wajib sendiri',()=>{
  const book=base(2000000)
  const a=book.accounts[0]
  const b=saveAccount(book,{label:'B',balance:100000,shares:[{profileId:'business',amount:100000}]})
  bill(book,'Fleksibel',4000000,1)
  bill(book,'Utama',1200000,2,'normal',a.id)
  bill(book,'Tambahan',1000000,2,'normal',a.id)
  observe(book,b.id,50000)
  const result=project(book,query)
  expect(result.status).toBe('blocked')
  expect(result.firstGap).toBeNull()
  expect(result.bySource[b.id]).toMatchObject({status:'blocked',amount:null})
  expect(result.bySource[a.id]).toMatchObject({status:'ready',amount:200000,day:'2027-01-13'})
})
