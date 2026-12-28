import {project} from '../../src/domain/projection'
import {newBook,newProfile,uid,type ProfileId,type Book} from '../../src/domain/model'
import {saveAccount} from '../../src/domain/accounts'
import {addDays} from '../../src/domain/day'
import {saveAgreement} from '../../src/domain/bills'
import {saveSchedule} from '../../src/domain/schedules'
import {commit,canonical} from '../../src/application/commit'
import {createKey,open,seal} from '../../src/storage/crypto'
import {validateBook} from '../../src/storage/schema'
import {writeActive,readSlot} from '../../src/storage/books'
import {exportBackup,inspectBackup} from '../../src/application/backup'
import {query,ready,shop} from '../scenarios'

function smallReference(){
  const book=shop()
  book.profiles.push(newProfile('personal'))
  book.activeProfileId='personal'
  saveAccount(book,{label:'Rumah',balance:1600000,shares:[{profileId:'personal',amount:1600000}]})
  saveSchedule(book,{label:'Rumah tangga',kind:'expense',amount:600000,startOn:query.today,frequency:'once',impact:'normal'})
  saveAgreement(book,{party:'Koperasi',label:'Cicilan',direction:'payable',
    bills:[{dueOn:'2027-01-13',amount:750000,openingPaid:0,impact:'normal'}]})
  ready(book)
  const personal=project(book,{...query,profileId:'personal'})
  const business=project(book,query)
  const gap=business.firstGap
  return {personal:personal.after,business:business.after,first:gap?.day,
    cause:business.needs.find(n=>n.key===gap?.triggerKeys[0])?.label}
}

const today='2027-01-11'
const profiles=['personal','business'] as const
function largeBook(){
  const book=newBook('business','Asia/Jakarta')
  book.profiles.push(newProfile('personal'))
  for(const profileId of profiles){
    book.activeProfileId=profileId
    const p=book.profiles.find(p=>p.id===profileId)!
    p.horizon=90
    p.checks={accounts:'entered',income:'none',expenses:'none',bills:'entered'}
    const balance=profileId==='personal'?16000000:4000000
    const accounts=Array.from({length:5},(_,i)=>saveAccount(book,{
      balance,label:profileId+' '+i,shares:[{profileId,amount:balance}],
    }))
    for(let i=0;i<1000;i++){
      const a=accounts[i%5]
      saveAgreement(book,{party:'Pihak '+i,label:'Tagihan '+i,direction:'payable',bills:[{
        amount:50000+1000*(i%10),dueOn:addDays(today,i%90),impact:'normal',openingPaid:0,
        sourceId:i%4===0?a.id:undefined,
      }]})
      const bill=book.bills.at(-1)!
      for(let j=0;j<2+i%2;j++){
        const input={amount:1000*(j+1),target:bill.id,accountId:a.id,happenedOn:today}
        const id=uid()
        book.movements.push({...input,id,profileId,label:'Angsuran '+i,kind:'out',balanceEffect:'direct'})
        a.stateVersion++
        book.changes.push({operationId:uid(),kind:'settle',profileId,affectedIds:[id,a.id,bill.id],
          createdAt:book.updatedAt,request:canonical({kind:'settle',input})})
      }
    }
  }
  book.revision.sequence=book.changes.length
  return validateBook(book)
}

// Independent arithmetic, with no reference to the ledger, its projection or calendar helpers.
function baseline(cash:number){
  const due=Array<number>(90).fill(0)
  for(let i=0;i<1000;i++)due[i%90]+=50000+1000*(i%10)-(i%2?6000:3000)
  const total=due.reduce((a,n)=>a+n,0)
  let rest=cash,first:string|null=null,shortage=0
  due.forEach((n,i)=>{
    rest-=n
    if(rest<0&&!first){
      first=new Date(Date.UTC(2027,0,11+i)).toISOString().slice(0,10)
      shortage=-rest
    }
  })
  return {cash,total,first,shortage,after:cash-total}
}
function summary(book:Book,profileId:ProfileId){
  const p=project(book,{today,horizon:90,profileId})
  return {cash:p.available,total:p.total,first:p.firstGap?.day??null,shortage:p.firstGap?.amount??0,after:p.after}
}
function p95(values:number[]){
  const sorted=values.slice().sort((a,b)=>a-b)
  return Math.ceil(sorted[Math.ceil(sorted.length*.95)-1]*100)/100
}
export async function measure(secret:string){
  const reference=smallReference()
  let book=largeBook()
  const input={profiles:book.profiles.length,accounts:book.accounts.length,bills:book.bills.length,movements:book.movements.length}
  const access=await createKey(secret,'local')
  await writeActive(null,await seal(book,access))
  const save:number[]=[],calc:number[]=[]
  const accountId=book.accounts[5].id
  let added=0
  const warmup=3,runs=30
  for(let i=0;i<runs+warmup;i++){
    const start=performance.now()
    const personal=summary(book,'personal'),business=summary(book,'business')
    const elapsed=performance.now()-start
    if(i>=warmup)calc.push(elapsed)
    if(personal.after!==30000000||business.after!==-30000000+added)throw Error('Unexpected balance')
    const amount=i+1
    const change={accountId,amount,happenedOn:today,label:'Setoran '+i,kind:'in' as const}
    const from=performance.now()
    const result=await commit({operationId:uid(),expected:book.revision,profileId:'business',
      command:{kind:'recordCash',input:change}},access,()=>true,book)
    const duration=performance.now()-from
    if(i>=warmup)save.push(duration)
    if(!result.ok)throw Error(result.code)
    added+=amount
    book=result.book
  }
  const slot=await readSlot()
  if(!slot)throw Error('Missing book')
  const loaded=await open(slot.data,access)
  const storedMatches=JSON.stringify(book)===JSON.stringify(loaded)
  const password=uid()
  const file=await exportBackup(loaded,password)
  const inspected=await inspectBackup(new Blob([file.bytes]),password)
  const archiveMatches=inspected.ok&&JSON.stringify(inspected.book)===JSON.stringify(loaded)
  const actual={personal:summary(loaded,'personal'),business:summary(loaded,'business')}
  const expected={personal:baseline(80000000),business:baseline(20000000+added)}
  return {reference,input,actual,expected,storedMatches,archiveMatches,timing:{
    runs,warmup,bytes:slot.data.length,recalculationP95Ms:p95(calc),localSaveP95Ms:p95(save),
  }}
}
export type Report=Awaited<ReturnType<typeof measure>>
