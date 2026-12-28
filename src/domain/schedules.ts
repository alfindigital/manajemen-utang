import {ensure} from './errors'
import {calendar,addDays,monthDay,validDay} from './day'
import {type Book,type Schedule,findById,uid} from './model'
import {amount,add} from './money'
import {amountByTarget,remaining} from './bills'
import {source} from './accounts'

export type ScheduleInput=Omit<Schedule,'id'|'profileId'|'stoppedFrom'>
export const occurrenceKey=(id:string,dueOn:string)=>id+'@'+dueOn

function inBounds(s:Schedule,d:string){
  return d>=s.startOn && (!s.endOn||d<=s.endOn) && (!s.stoppedFrom||d<s.stoppedFrom)
}
export function hasDay(s:Schedule,d:string){
  if(!validDay(d)||!inBounds(s,d))return false
  if(s.frequency==='once')return d===s.startOn
  if(s.frequency==='weekly')return (+calendar(d)-+calendar(s.startOn))%604800000===0
  const offset=(Number(d.slice(0,4))-Number(s.startOn.slice(0,4)))*12+Number(d.slice(5,7))-Number(s.startOn.slice(5,7))
  return d===monthDay(s.startOn,offset,s.anchorDay)
}
export function expand(s:Schedule,through:string){
  const dates:{key:string,dueOn:string}[]=[]
  for(let i=0,d=s.startOn; d<=through&&inBounds(s,d); i++){
    dates.push({key:occurrenceKey(s.id,d),dueOn:d})
    if(s.frequency==='once'||d===through||d===s.endOn)break
    if(s.frequency==='monthly'&&d.slice(0,7)==='9999-12')break
    if(s.frequency==='weekly'&&d>'9999-12-24')break
    d=s.frequency==='weekly'?addDays(s.startOn,(i+1)*7):monthDay(s.startOn,i+1,s.anchorDay)
  }
  return dates
}

export function checkSchedule(book:Book,s:ScheduleInput,p=book.activeProfileId){
  amount(s.amount)
  ensure(s.label.trim()&&s.label.trim().length<=100,'INVALID_NAME')
  ensure(validDay(s.startOn)&&(s.endOn===undefined||(validDay(s.endOn)&&s.endOn>=s.startOn)),'INVALID_DATE')
  if(s.anchorDay!==undefined)ensure(s.frequency==='monthly'&&monthDay(s.startOn,0,s.anchorDay)===s.startOn,'INVALID_DATE')
  if(s.sourceId!==undefined){
    ensure(s.kind==='expense','SOURCE_MISMATCH')
    source(book,s.sourceId,p)
  }
  if(s.kind==='promise'){
    ensure(s.frequency==='once'&&s.billId,'INCOMPLETE')
    const bill=findById(book.bills,s.billId)
    const agreement=findById(book.agreements,bill.agreementId)
    ensure(bill.profileId===p&&agreement.direction==='receivable','PROFILE_MISMATCH')
  }else ensure(!s.billId,'PROFILE_MISMATCH')
}
export function saveSchedule(book:Book,input:ScheduleInput){
  checkSchedule(book,input)
  if(input.kind==='promise'){
    const b=findById(book.bills,input.billId!)
    ensure(input.amount<=remaining(b,book.movements),'OVERPAYMENT','Janji melebihi sisa piutang yang dipilih.')
  }
  const row={...input,id:uid(),label:input.label.trim(),profileId:book.activeProfileId}
  book.schedules.push(row)
  return row
}
export function reviseOccurrence(book:Book,id:string,dueOn:string,value:number|null,reason:string){
  const s=findById(book.schedules,id)
  ensure(s.profileId===book.activeProfileId,'PROFILE_MISMATCH')
  ensure(reason.trim(),'INCOMPLETE')
  ensure(hasDay(s,dueOn),'INVALID_DATE')
  const key=occurrenceKey(id,dueOn)
  ensure(!book.movements.some(m=>m.target===key||m.reminder===key),'DUPLICATE_CONFLICT','Kejadian sudah memiliki transaksi. Periksa riwayat untuk melakukan koreksi.')
  if(value!==null){
    amount(value)
    if(s.billId)ensure(value<=remaining(findById(book.bills,s.billId),book.movements),'OVERPAYMENT')
  }
  const index=book.exceptions.findIndex(e=>e.scheduleId===id&&e.dueOn===dueOn)
  const patch={scheduleId:id,dueOn,amountOverride:value}
  if(index>=0)book.exceptions[index]=patch
  else book.exceptions.push(patch)
}
// Editing the amount on a short month must preserve the day of the original series.
export function continuationAnchor(s:Schedule,from:string,startOn:string,frequency:Schedule['frequency']){
  if(s.frequency==='monthly'&&frequency==='monthly'&&startOn===from)return s.anchorDay??Number(s.startOn.slice(-2))
}
export function reviseSeries(book:Book,id:string,from:string,input:ScheduleInput,reason:string){
  const s=findById(book.schedules,id)
  ensure(s.profileId===book.activeProfileId && s.kind===input.kind,'PROFILE_MISMATCH')
  ensure(s.frequency!=='once' && reason.trim(),'INCOMPLETE')
  ensure(hasDay(s,from)&&input.startOn>=from,'INVALID_DATE')
  ensure(!book.movements.some(m=>[m.target,m.reminder].some(k=>k?.startsWith(id+'@')&&k.slice(-10)>=from))&&
    !book.exceptions.some(e=>e.scheduleId===id&&e.dueOn>=from),'DUPLICATE_CONFLICT',
    'Ada transaksi atau perubahan setelah tanggal ini. Pilih kejadian berikutnya yang belum diubah.')
  const next=saveSchedule(book,{...input,anchorDay:continuationAnchor(s,from,input.startOn,input.frequency)})
  s.stoppedFrom=from
  return next
}
export function events(book:Book,through:string,p=book.activeProfileId){
  const totals=amountByTarget(book.movements)
  const paid=new Map<string,number>()
  for(const m of book.movements){
    if(m.reminder)paid.set(m.reminder,add(paid.get(m.reminder)??0,m.reversesId?-m.amount:m.amount))
  }
  const patches=new Map(book.exceptions.map(e=>[occurrenceKey(e.scheduleId,e.dueOn),e.amountOverride]))
  const bills=new Map(book.bills.map(b=>[b.id,b]))
  const result=[]
  for(const schedule of book.schedules){
    if(schedule.profileId!==p)continue
    for(const {key,dueOn} of expand(schedule,through)){
      const value=patches.get(key)
      if(value===null)continue
      const amount=value??schedule.amount
      const settled=totals.get(key)??paid.get(key)??0
      const rest=schedule.billId?Math.min(amount-settled,remaining(bills.get(schedule.billId)!,totals)):amount-settled
      if(rest>0)result.push({key,dueOn,schedule,rest,amount})
    }
  }
  return result.sort((a,b)=>a.dueOn.localeCompare(b.dueOn)||a.key.localeCompare(b.key))
}
export type EventRow=ReturnType<typeof events>[number]
