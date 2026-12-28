import {useState} from 'react'
import {addDays,formatDay} from '../../domain/day'
import {rupiah} from '../../domain/money'
import {events} from '../../domain/schedules'
import {useScreen} from '../../ui/context'
import {PaymentReview} from '../records/PaymentReview'
export function CashForm({kind}:{kind:'in'|'out'}){
  const {book,profile,today,show}=useScreen()
  const [direct,choose]=useState(false)
  const [agreementId,setAgreement]=useState('')
  const out=kind==='out'
  const upcoming=events(book,addDays(today,profile.horizon-1)).filter(e=>(e.schedule.kind==='expense')===out)
  const related=book.agreements.filter(a=>a.profileId===profile.id&&(a.direction==='receivable')===out)
  if(!direct&&upcoming.length)return <div className="stack">
    <div><h3>Terkait jadwal yang ada?</h3><p>Pilih jadwal agar sisanya ikut diperbarui.</p></div>
    {upcoming.map(e=><button className="choice" key={e.key} onClick={()=>show('Catat transaksi',<PaymentReview target={e.key}/>)}>
      <span>{e.schedule.label}<small>{formatDay(e.dueOn,true)} · {rupiah(e.rest)}</small></span>
    </button>)}
    <button className="secondary" onClick={()=>choose(true)}>Transaksi lain</button>
  </div>
  return <div className="stack">
    {related.length>0&&<label>{out?'Pemberian pinjaman (opsional)':'Pencairan pinjaman (opsional)'}
      <select value={agreementId} onChange={e=>setAgreement(e.target.value)}>
        <option value="">Tidak terkait pinjaman</option>
        {related.map(a=><option value={a.id} key={a.id}>{a.label} · {book.parties.find(p=>p.id===a.partyId)?.label}</option>)}
      </select>
    </label>}
    <small>Untuk pelunasan utang atau piutang, pilih tagihannya di Catatan supaya sisa ikut berubah.</small>
    <PaymentReview key={agreementId} kind={kind} agreementId={agreementId||undefined}/>
  </div>
}
