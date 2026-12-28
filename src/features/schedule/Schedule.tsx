import {useState} from 'react'
import {ArrowDownLeft,ArrowUpRight,Plus,ChevronRight} from 'lucide-react'
import {addDays,formatDay} from '../../domain/day'
import {events,type EventRow} from '../../domain/schedules'
import {rupiah} from '../../domain/money'
import {billIndex} from '../../domain/bills'
import {useScreen,useSubmit} from '../../ui/context'
import {AmountField,Submit,TextField,asMoney} from '../../ui/Fields'
import {BillList} from '../records/Records'
import {ScheduleForm,kinds} from './ScheduleForm'
import {PaymentReview} from '../records/PaymentReview'
import {HistoryButton} from '../records/History'

export function ScheduleRows({rows}:{rows:EventRow[]}){
  const {show,today}=useScreen()
  return <div className="rows">{rows.map(r=>{
    const out=r.schedule.kind==='expense'
    const Icon=out?ArrowUpRight:ArrowDownLeft
    return <div key={r.key} className="entry">
      <button className="tap row" onClick={()=>show('Detail jadwal',<EventDetail row={r}/>)}>
        <span className="mini"><Icon/></span>
        <span className="grow"><strong>{r.schedule.label}</strong><small>{kinds[r.schedule.kind]} · {formatDay(r.dueOn)}</small></span>
        <span className="money">{rupiah(r.rest)}<small className={out&&r.dueOn<today?'negative':''}>{out?r.dueOn<today?'Terlambat':'Belum dibayar':'Belum diterima'}</small></span>
        <ChevronRight/>
      </button>
    </div>
  })}</div>
}
export function EventDetail({row}:{row:EventRow}){
  const {show}=useScreen()
  const {error,writing,submit}=useSubmit()
  const [text,setText]=useState(String(row.amount))
  const [cancel,setCancel]=useState(false)
  const [reason,setReason]=useState('')
  const s=row.schedule
  return <div className="stack">
    <div><small>{kinds[s.kind]}</small><h3>{s.label}</h3><p>{formatDay(row.dueOn,true)}</p></div>
    <div><small>{s.kind==='expense'?'Belum dibayar':'Belum diterima'}</small><strong className="money big">{rupiah(row.rest)}</strong></div>
    <button className="primary" onClick={()=>show('Catat transaksi',<PaymentReview target={row.key}/>)}>{s.kind==='expense'?'Catat pembayaran':'Catat uang masuk'}</button>
    <HistoryButton target={row.key}/>
    <details>
      <summary>Ubah kejadian ini saja</summary>
      <form className="stack" onSubmit={e=>{
        e.preventDefault()
        void submit(()=>({kind:'reviseOccurrence',id:s.id,dueOn:row.dueOn,value:cancel?null:asMoney(text),reason:reason.trim()}),'Jadwal diperbarui')
      }}>
        <label className="check"><input type="checkbox" checked={cancel} onChange={e=>setCancel(e.target.checked)}/>Batalkan kejadian ini</label>
        {!cancel&&<AmountField label="Nominal baru" value={text} onChange={setText}/>}
        <TextField label="Alasan perubahan" value={reason} onChange={setReason} long/>
        <Submit error={error} writing={writing}>Simpan perubahan</Submit>
      </form>
    </details>
    {s.frequency!=='once'&&<button className="secondary" onClick={()=>show('Ubah rangkaian',<ScheduleForm edit={row}/>)}>Ubah mulai tanggal ini</button>}
  </div>
}
export function Schedule(){
  const {book,profile,show,today}=useScreen()
  const [extent,extend]=useState(0)
  const through=addDays(today,profile.horizon-1+extent)
  const bills=billIndex(book).filter(r=>r.rest>0&&r.bill.dueOn<=through)
  const all=events(book,through)
  const dates=[...new Set([...bills.map(r=>r.bill.dueOn),...all.map(r=>r.dueOn)])].sort()
  return <div className="stack">
    <div className="line"><h1>Jadwal</h1><button className="primary" onClick={()=>show('Tambah jadwal',<ScheduleForm/>)}><Plus/>Tambah jadwal</button></div>
    <p>Tunggakan dan jadwal terbuka sampai {formatDay(through,true)}. Pemasukan belum dihitung sebagai kas.</p>
    {dates.length===0&&<div className="panel"><p>Belum ada jadwal dalam rentang ini.</p></div>}
    {dates.map(d=><section className="panel stack" key={d}>
      <h2>{d===today?'Hari ini · ':''}{formatDay(d,true)}</h2>
      {bills.some(r=>r.bill.dueOn===d)&&<BillList rows={bills.filter(r=>r.bill.dueOn===d)}/>}
      {all.some(r=>r.dueOn===d)&&<ScheduleRows rows={all.filter(r=>r.dueOn===d)}/>}
    </section>)}
    <button className="secondary" onClick={()=>extend(extent+90)}>Lihat 90 hari berikutnya</button>
  </div>
}
