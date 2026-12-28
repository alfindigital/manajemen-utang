import {base,bill,query} from '../scenarios'
import {newProfile,uid,type Book} from '../../src/domain/model'
import {saveAccount} from '../../src/domain/accounts'
import {compare} from '../../src/domain/priority'
import {commit,canonical} from '../../src/application/commit'
import type {Command} from '../../src/application/commands'
import {createKey,keyFor,open,seal} from '../../src/storage/crypto'
import {readSlot,writeActive} from '../../src/storage/books'

// A restore issues a new epoch. Every other field must make the round trip.
function contents(book:Book){
  return {epoch:book.revision.epoch,body:canonical({...book,revision:{sequence:book.revision.sequence}})}
}
export async function readContents(secret:string){
  const slot=await readSlot()
  if(!slot||slot.restorePending)throw Error('No committed copy')
  return contents(await open(slot.data,await keyFor(secret,slot.data,'local')))
}
export async function prepareSource(secret:string){
  let book=base(2000000)
  book.profiles.push(newProfile('personal'))
  book.profiles[0].horizon=query.horizon
  const a=book.accounts[0]
  a.balance=3000000
  a.shares.push({profileId:'personal',amount:1000000})
  const b=saveAccount(book,{balance:0,label:'Tujuan',shares:[{profileId:'business',amount:0}]})
  const x=bill(book,'Bahan',500000,1),y=bill(book,'Stok',300000,2)
  const key=await createKey(secret,'local')
  await writeActive(null,await seal(book,key))
  async function save(command:Command){
    const result=await commit({operationId:uid(),expected:book.revision,profileId:'business',command},key,()=>true,book)
    if(!result.ok)throw Error(result.code)
    book=result.book
  }
  const settlement={accountId:a.id,amount:100000,happenedOn:query.today}
  await save({kind:'settle',input:{...settlement,target:x.id}})
  await save({kind:'correctMovement',input:{id:book.movements[0].id,reason:'Periksa kuitansi',
    replacement:{...settlement,amount:80000}}})
  await save({kind:'saveOrder',input:{horizon:7,basis:compare(book,query).basis,orderedKeys:[y.id,x.id]}})
  await save({kind:'sendTransfer',input:{fromId:a.id,toId:b.id,amount:50000,sentOn:query.today}})
  await save({kind:'observe',accountId:a.id,balance:2820000})
  return contents(book)
}
