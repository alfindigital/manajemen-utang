import {test,expect} from 'vitest'
import {applyCommand,type Command} from '../src/application/commands'
import {canonical} from '../src/application/commit'
import {dayIn} from '../src/domain/day'
import {newBook,uid,type Book} from '../src/domain/model'
import {validateBook} from '../src/storage/schema'
import {createKey,seal} from '../src/storage/crypto'
import {inspectBackup} from '../src/application/backup'
import {compare} from '../src/domain/priority'
import {ready} from './scenarios'

function apply(book:Book,command:Command){
  const profileId=book.activeProfileId
  const effects=applyCommand(book,command)
  book.changes.push({...effects,profileId,operationId:uid(),kind:command.kind,request:canonical(command),createdAt:book.updatedAt})
  book.revision.sequence++
  return effects.affectedIds
}
function sample(){
  const book=newBook('personal','Asia/Jakarta')
  const date=dayIn(book.timeZone)
  const [accountId]=apply(book,{kind:'saveAccount',account:{label:'Harian',balance:1000000,shares:[{profileId:'personal',amount:1000000}]}})
  apply(book,{kind:'saveProfile',id:'business'})
  apply(book,{kind:'allocate',id:accountId,shares:[{profileId:'personal',amount:600000},{profileId:'business',amount:400000}]})
  const [other]=apply(book,{kind:'saveAccount',account:{label:'Toko',balance:0,shares:[{profileId:'business',amount:0}]}})
  apply(book,{kind:'switchProfile',id:'personal'})
  const terms={amount:300000,dueOn:date,openingPaid:0,impact:'normal' as const}
  const [,target]=apply(book,{kind:'saveAgreement',input:{direction:'payable',label:'Kursi',party:'Toko',bills:[terms,terms]}})
  const [id]=apply(book,{kind:'settle',input:{amount:100000,accountId,target,happenedOn:date}})
  apply(book,{kind:'correctMovement',input:{id,reason:'Alasan khusus Pribadi',replacement:{accountId,amount:50000,happenedOn:date}}})
  return {book,target,accountId,other,date}
}

test('S04 tolak koreksi lintas profil sebelum membuka pratinjau meski berkas bisa didekripsi',async()=>{
  const {book}=sample()
  const password=uid(),key=await createKey(password,'backup')
  const read=async()=>inspectBackup(new Blob([await seal(book,key,book.updatedAt)]),password)
  expect((await read()).ok).toBe(true)
  book.changes.at(-1)!.profileId='business'
  expect(await read()).toEqual({ok:false,code:'INVALID_BACKUP'})
  expect(()=>validateBook(book)).toThrow('INVALID_BOOK')
},30000)
test('riwayat menolak jenis, rekening, gerakan, tagihan dan perubahan yang dirujuk secara keliru',()=>{
  const {book,other,target}=sample()
  expect(validateBook(book)).toEqual(book)
  for(const change of book.changes){
    const prior=change.affectedIds
    for(let i=0;i<prior.length;i++){
      change.affectedIds=prior.with(i,uid())
      expect(()=>validateBook(book),change.kind+' '+i).toThrow('INVALID_BOOK')
    }
    change.affectedIds=prior
  }
  for(const patch of [
    {profileId:'business' as const},{kind:'unknown'},{kind:'settle'},
    {request:canonical({kind:'horizon',days:30})},{affectedIds:[target,other]},
    {affectedIds:[]},{affectedIds:[...book.changes.at(-1)!.affectedIds,other]},
  ]){
    const invalid=structuredClone(book)
    Object.assign(invalid.changes.at(-1)!,patch)
    expect(()=>validateBook(invalid)).toThrow('INVALID_BOOK')
  }
})
test('riwayat pembagian, urutan lama, jadwal yang diubah dan kiriman antar rekening tetap terbaca',()=>{
  const {book,other,accountId,date}=sample()
  const input={label:'Sewa',kind:'expense' as const,startOn:date,frequency:'monthly' as const,amount:100000,impact:'normal' as const}
  const [id]=apply(book,{kind:'saveSchedule',input})
  ready(book)
  const {basis,projection}=compare(book,{profileId:'personal',today:date,horizon:30})
  apply(book,{kind:'saveOrder',input:{horizon:30,basis,orderedKeys:projection.needs.map(n=>n.key)}})
  apply(book,{kind:'reviseSeries',id,dueOn:date,input:{...input,amount:120000},reason:'Tarif naik'})
  apply(book,{kind:'switchProfile',id:'business'})
  const [transfer]=apply(book,{kind:'sendTransfer',input:{fromId:accountId,toId:other,sentOn:date,amount:100000}})
  apply(book,{kind:'receiveTransfer',id:transfer,day:date})
  apply(book,{kind:'reverseTransfer',id:transfer,reason:'Salah catat'})
  expect(validateBook(book)).toEqual(book)
  const invalid=structuredClone(book)
  invalid.changes.find(c=>c.kind==='saveOrder')!.affectedIds[0]=other
  expect(()=>validateBook(invalid)).toThrow('INVALID_BOOK')
})
