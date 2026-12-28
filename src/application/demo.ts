import {active,newBook,uid,type Book} from '../domain/model'
import {addDays,dayIn} from '../domain/day'
import {saveAccount} from '../domain/accounts'
import {saveAgreement} from '../domain/bills'
import {saveSchedule} from '../domain/schedules'
import {ensure} from '../domain/errors'
import {saveProfile,switchProfile} from './profiles'
import {canonical,stageChange} from './commit'
import type {Command} from './commands'

export function editDemo(book:Book,command:Command,id:string=uid()){
  const prior=book.changes.find(c=>c.operationId===id)
  const request=canonical(command)
  if(prior){
    ensure(prior.request===request&&prior.profileId===book.activeProfileId,'DUPLICATE_CONFLICT')
    return book
  }
  return stageChange(book,command,id,request).book
}

// The example is rebuilt for the current calendar day. No saved book or key is needed.
export function createDemoBook(){
  const book=newBook('business','Asia/Jakarta')
  const today=dayIn(book.timeZone)
  const day=(offset:number)=>addDays(today,offset)
  saveProfile(book,'personal')
  const shared=saveAccount(book,{label:'Rekening bersama',balance:3_300_000,shares:[
    {profileId:'personal',amount:1_000_000},{profileId:'business',amount:2_300_000},
  ]})
  saveAccount(book,{label:'Tabungan',balance:1_000_000,shares:[{profileId:'personal',amount:1_000_000}]})
  const debit=saveAccount(book,{label:'Bank Motor',balance:100_000,shares:[{profileId:'personal',amount:100_000}]})
  saveAgreement(book,{party:'Koperasi Sejahtera',label:'Motor',direction:'payable',bills:[1,31,61].map(offset=>({
    amount:500_000,openingPaid:0,dueOn:day(offset),impact:'normal',sourceId:debit.id,
    parts:{principal:450_000,interest:40_000,fees:10_000},
  }))})
  saveAgreement(book,{party:'Rani',label:'Patungan tiket',direction:'receivable',bills:[
    {amount:225_000,openingPaid:0,dueOn:day(3),impact:'normal'},
  ]})
  saveSchedule(book,{kind:'income',label:'Gaji bulanan',startOn:day(4),frequency:'monthly',amount:5_000_000,impact:'normal'})
  active(book).checks={accounts:'entered',income:'entered',expenses:'none',bills:'entered'}

  switchProfile(book,'business')
  saveAgreement(book,{party:'Sinar Kemasan',label:'Gelas kertas',direction:'payable',bills:[
    {amount:1_800_000,openingPaid:0,dueOn:day(1),impact:'normal'},
  ]})
  const packaging=book.bills.at(-1)!
  saveAgreement(book,{party:'Kopi Merapi',label:'Biji kopi',direction:'payable',bills:[
    {amount:900_000,openingPaid:0,dueOn:day(2),impact:'high',impactNote:'Pasokan kopi tertahan'},
  ]})
  saveAgreement(book,{party:'Toko Melati',label:'Pesanan kopi susu',direction:'receivable',bills:[
    {amount:800_000,openingPaid:0,dueOn:today,impact:'normal'},
  ]})
  saveSchedule(book,{kind:'promise',label:'Toko Melati',startOn:today,frequency:'once',amount:800_000,
    impact:'normal',billId:book.bills.at(-1)!.id})
  saveSchedule(book,{kind:'expense',label:'Internet kedai',startOn:day(8),frequency:'monthly',amount:250_000,impact:'normal'})
  active(book).checks={accounts:'entered',income:'entered',expenses:'entered',bills:'entered'}
  return editDemo(book,{kind:'settle',input:{
    accountId:shared.id,target:packaging.id,happenedOn:day(-1),amount:300_000,
  }})
}
