import {useState} from 'react'
import {billIndex} from '../../domain/bills'
import {formatDay} from '../../domain/day'
import {rupiah} from '../../domain/money'
import type {Parts} from '../../domain/model'
import {useScreen,useSubmit} from '../../ui/context'
import {TotalLine,TextField,Submit} from '../../ui/Fields'
import {AgreementForm} from './AgreementForm'
import {partLabels} from './Terms'
import {ScheduleForm} from '../schedule/ScheduleForm'
import {PaymentReview} from './PaymentReview'
import {HistoryButton} from './History'
import {EvidenceButton} from '../accounts/Reconcile'

export function Detail({id}:{id:string}){
  const {book,show}=useScreen()
  const {error,writing,submit}=useSubmit()
  const [reason,setReason]=useState('')
  const row=billIndex(book).find(r=>r.bill.id===id)
  if(!row)return <p>Tagihan tidak tersedia untuk profil ini.</p>
  const {bill,agreement,party,rest}=row
  const paid=bill.amount-rest
  const payable=agreement.direction==='payable'
  const cancelled=bill.state==='cancelled'
  return <div className="stack">
    <div>
      <small>{payable?'Bayar ke':'Terima dari'} {party.label}</small>
      <h3>{agreement.label} · Cicilan {bill.number}</h3>
      <p>Jatuh tempo {formatDay(bill.dueOn,true)}</p>
    </div>
    <div className="stack subtle">
      {cancelled?<strong>Tagihan dibatalkan</strong>:<div><small>{payable?'Sisa utang':'Sisa piutang'}</small><strong className="money big">{rupiah(rest)}</strong></div>}
      <TotalLine label="Total resmi" value={bill.amount}/>
      {!cancelled&&<TotalLine label="Terbayar" value={paid}/>}
      {!!bill.openingPaid&&<small>Termasuk {rupiah(bill.openingPaid)} yang sudah terbayar saat mulai.</small>}
    </div>
    {bill.sourceId&&<p>Rekening wajib · {book.accounts.find(a=>a.id===bill.sourceId)?.label}</p>}
    {rest>0&&<button className="primary" onClick={()=>show(payable?'Catat pembayaran':'Catat uang masuk',<PaymentReview target={bill.id}/>)}>
      {payable?'Catat pembayaran':'Catat uang masuk'}
    </button>}
    {payable&&<p>Dampak {({normal:'biasa',high:'tinggi',unknown:'belum dinilai'})[bill.impact]}{bill.impactNote?' · '+bill.impactNote:''}</p>}
    <details>
      <summary>Rincian tagihan</summary>
      {(Object.keys(partLabels) as Array<keyof Parts>).map(k=><div key={k} className="line">
        <span>{partLabels[k]}</span><strong>{bill.parts?.[k]===undefined?'Belum dirinci':rupiah(bill.parts[k]!)}</strong>
      </div>)}
    </details>
    {!cancelled&&<button className="secondary" onClick={()=>show('Ubah tagihan',<AgreementForm existing={bill} initial={agreement.direction}/>)}>Ubah tagihan</button>}
    <HistoryButton target={id}/>
    {!cancelled&&<EvidenceButton target={id}/>}
    {!payable&&rest>0&&<button className="secondary" onClick={()=>show('Janji bayar',<ScheduleForm initial="promise" receivable={bill.id}/>)}>Tambah janji bayar</button>}
    {!cancelled&&!paid&&<details>
      <summary>Batalkan tagihan</summary>
      <form className="stack" onSubmit={e=>{e.preventDefault();void submit(()=>({kind:'reviseBill',id,bill,reason,cancel:true}),'Tagihan dibatalkan')}}>
        <p>Tagihan tetap ada di riwayat dan tidak masuk hitungan berikutnya.</p>
        <TextField label="Alasan pembatalan" value={reason} onChange={setReason} long/>
        <Submit writing={writing} error={error}>Konfirmasi pembatalan</Submit>
      </form>
    </details>}
  </div>
}
