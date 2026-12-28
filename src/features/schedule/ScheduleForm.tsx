import {useState} from 'react'
import {addDays,formatDay,monthDay,validDay} from '../../domain/day'
import {type Schedule} from '../../domain/model'
import {billIndex} from '../../domain/bills'
import {continuationAnchor,type ScheduleInput,type EventRow} from '../../domain/schedules'
import {rupiah} from '../../domain/money'
import {useScreen,useSubmit} from '../../ui/context'
import {TextField,AmountField,DayField,Submit,asMoney,asName,asDate} from '../../ui/Fields'
import {Terms,termsOf,termsValue} from '../records/Terms'

export const kinds={expense:'Pengeluaran rutin',income:'Pemasukan terjadwal',promise:'Janji bayar'}
export function ScheduleForm({initial,receivable,edit}:{initial?:Schedule['kind'],receivable?:string,edit?:EventRow}){
  const {book,today}=useScreen()
  const {error,writing,submit}=useSubmit()
  const s=edit?.schedule
  const [kind,setKind]=useState<Schedule['kind']>(s?.kind??initial??'expense')
  const [label,setName]=useState(s?.label??'')
  const [text,setText]=useState(String(s?.amount??''))
  const [date,setDate]=useState(edit?.dueOn??today)
  const [frequency,setFreq]=useState<Schedule['frequency']>(s?.frequency??'once')
  const [end,setEnd]=useState(s?.endOn??'')
  const [billId,setBill]=useState(receivable??'')
  const [reason,setReason]=useState('')
  const [terms,setTerms]=useState(termsOf(s))
  const promise=kind==='promise'
  const repeat=!promise&&frequency!=='once'
  const future=()=>{
    if(!repeat||!validDay(date)||date.startsWith('9999'))return []
    const anchor=edit?continuationAnchor(edit.schedule,edit.dueOn,date,frequency):undefined
    return [1,2].map(i=>frequency==='weekly'?addDays(date,i*7):monthDay(date,i,anchor)).filter(d=>!end||d<=end)
  }
  const rows=billIndex(book).filter(r=>r.agreement.direction==='receivable'&&r.rest>0)
  function build(){
    const input:ScheduleInput={
      label:asName(label),kind,amount:asMoney(text),startOn:asDate(date),endOn:repeat&&end?asDate(end):undefined,
      frequency:promise?'once':frequency,billId:promise?billId:undefined,...termsValue(kind==='expense'?terms:termsOf()),
    }
    if(edit)return {kind:'reviseSeries' as const,id:edit.schedule.id,dueOn:edit.dueOn,input,reason:reason.trim()}
    return {kind:'saveSchedule' as const,input}
  }
  return <form className="stack" onSubmit={e=>{e.preventDefault();void submit(build,'Jadwal tersimpan')}}>
    {initial||s?<strong>{kinds[kind]}</strong>:<label>Jenis jadwal
      <select value={kind} onChange={e=>setKind(e.target.value as Schedule['kind'])}>
        {Object.entries(kinds).map(([k,v])=><option key={k} value={k}>{v}</option>)}
      </select>
    </label>}
    {promise&&(rows.length?<label>Piutang terkait
      <select value={billId} required onChange={e=>setBill(e.target.value)}>
        <option value="">Pilih piutang</option>
        {rows.map(r=><option key={r.bill.id} value={r.bill.id}>{r.party.label} · {r.agreement.label} #{r.bill.number} · {rupiah(r.rest)}</option>)}
      </select>
    </label>:<p>Catat piutang dulu di menu Catatan untuk membuat janji bayar.</p>)}
    <TextField label="Nama jadwal" value={label} onChange={setName}/>
    <AmountField label="Nominal" value={text} onChange={setText}/>
    <DayField label="Tanggal" value={date} min={edit?.dueOn} onChange={setDate}/>
    {!promise&&<label>Perulangan
      <select value={frequency} onChange={e=>setFreq(e.target.value as Schedule['frequency'])}>
        <option value="once">Sekali</option><option value="weekly">Setiap minggu</option><option value="monthly">Setiap bulan</option>
      </select>
    </label>}
    {repeat&&<>
      <DayField label="Berakhir (opsional)" value={end} min={date} optional onChange={setEnd}/>
      {future().length>0&&<small>Berikutnya {future().map(d=>formatDay(d)).join(' dan ')}</small>}
    </>}
    {kind==='expense'?<Terms value={terms} onChange={patch=>setTerms({...terms,...patch})}/>:
      <div className="info">Ini pengingat. Kas bertambah saat kamu mencatat uang yang sudah diterima.</div>}
    {edit&&<TextField label="Alasan perubahan" value={reason} onChange={setReason} long/>}
    <Submit error={error} writing={writing} disabled={promise&&!billId}>Simpan jadwal</Submit>
  </form>
}
