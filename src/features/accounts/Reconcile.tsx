import {useState,type FormEvent} from 'react'
import {CircleAlert} from 'lucide-react'
import {type Account,type Book,profileName} from '../../domain/model'
import {ensure,messageOf} from '../../domain/errors'
import {pendingFor,shareOf,source,allocate} from '../../domain/accounts'
import {formatDay,addDays} from '../../domain/day'
import {billIndex} from '../../domain/bills'
import {events} from '../../domain/schedules'
import {rupiah} from '../../domain/money'
import {type Link,matchEvidence,reconcile} from '../../domain/reconciliation'
import {targetInfo} from '../../domain/settlement'
import type {Command} from '../../application/commands'
import {useScreen,useSubmit} from '../../ui/context'
import {AmountField,TextField,DayField,TotalLine,Submit,Problem,asMoney,asName,maybeMoney} from '../../ui/Fields'
import {ShareFields,splitFrom,partsOf} from './Allocation'
import {accountsOf} from '../../domain/accounts'

export function EvidenceButton({target}:{target?:string}){
  const {book,show}=useScreen()
  const choices=accountsOf(book)
  if(!choices.length)return null
  return <button className="secondary" onClick={()=>show('Pilih rekening',<div className="stack">
    <p>Pilih rekening yang saldonya sudah mencakup transaksi ini.</p>
    {choices.map(a=><button key={a.id} className="choice" onClick={()=>show('Tautkan bukti',<Reconcile id={a.id} target={target}/>)}>{a.label}</button>)}
  </div>,true)}>Tautkan bukti</button>
}

function difference(n:number){
  return !n?'Saldo sudah sama':`Saldo bank lebih ${n<0?'rendah':'tinggi'} ${rupiah(Math.abs(n))}`
}
export function Observe({id}:{id:string}){
  const {book,show,close,writing,save}=useScreen()
  const a=source(book,id)
  const [value,setValue]=useState('')
  const [error,setError]=useState('')
  const n=maybeMoney(value)
  const diff=n===undefined?undefined:n-a.balance
  async function submit(start:boolean){
    if(writing)return
    try{
      const balance=asMoney(value,true)
      await save({kind:'observe',accountId:id,balance})
      if(start&&diff)show('Cocokkan saldo',<Reconcile id={id}/>)
      else close(diff?'Selisih ditandai':'Saldo sudah cocok')
    }catch(e){setError(messageOf(e))}
  }
  return <form className="stack" onSubmit={e=>{e.preventDefault();void submit(true)}}>
    <div><h3>{a.label}</h3><p>Bandingkan dengan saldo bank yang kamu lihat sendiri. Jika dipakai bersama, masukkan saldo penuh.</p></div>
    <TotalLine label="Saldo tercatat" value={a.balance}/>
    <AmountField label="Saldo bank sekarang" value={value} onChange={setValue}/>
    {diff!==undefined&&<div className={!diff?'info':'notice'}>{difference(diff)}.</div>}
    {!!diff&&<small>Selisih akan ditandai dulu. Saran yang bergantung pada rekening ini ditahan sampai saldo cocok.</small>}
    <Submit error={error} writing={writing}>{diff?'Cocokkan sekarang':'Konfirmasi saldo'}</Submit>
    {!!diff&&<button className="secondary" type="button" disabled={writing} onClick={()=>submit(false)}>Tandai dan cocokkan nanti</button>}
  </form>
}
type Mode='other'|'withdraw'|Link['kind']
type Review={command:Command,next:Book,adjustment:number}
export function Reconcile({id,target,transfer}:{id:string,target?:string,transfer?:string}){
  const {book,today,profile}=useScreen()
  const a=source(book,id)
  const open=pendingFor(book,id)
  const {error,setError,writing,submit}=useSubmit()
  const transfers=book.transfers.filter(t=>t.toId===id&&t.profileId===profile.id&&t.state==='in_transit')
  const [mode,setMode]=useState<Mode>(()=>{
    if(transfer)return 'transfer'
    if(open&&!target)return 'other'
    const hasOpening=book.bills.some(b=>b.profileId===profile.id&&b.openingPaid>0&&b.state==='active'&&(!target||target===b.id))
    return hasOpening?'opening':'newly_found'
  })
  const [reason,setReason]=useState('')
  const [split,setSplit]=useState(()=>splitFrom(a))
  const [evidenceId,setCode]=useState('')
  const [value,setValue]=useState('')
  const [date,setDate]=useState(today)
  const [ref,choose]=useState(transfer??target??'')
  const chosen=mode==='transfer'?transfers.find(t=>t.id===ref):undefined
  const [review,setReview]=useState<Review>()
  const [agree,accept]=useState(false)
  const [repeat,setRepeat]=useState(false)
  const [confirmAdjust,setAdjust]=useState(false)
  const attach=mode!=='withdraw'&&mode!=='other'
  const reversed=new Set(book.movements.map(m=>m.reversesId))
  const incoming=book.movements.filter(m=>m.accountId===id&&m.profileId===profile.id&&m.target&&!m.reversesId&&!reversed.has(m.id))
  const prior=incoming.find(m=>m.id===ref)
  const bills=billIndex(book).filter(r=>r.bill.state==='active'&&(mode==='opening'?r.bill.openingPaid>0:r.rest>0))
  const proposed=mode==='newly_found'?events(book,addDays(today,89)).filter(e=>!e.schedule.sourceId||e.schedule.sourceId===id):[]
  const amount=maybeMoney(value)
  const options=bills.map(r=>({key:r.bill.id,name:`${r.party.label} · ${r.agreement.label} #${r.bill.number} · ${rupiah(mode==='opening'?r.bill.openingPaid:r.rest)}`}))
  const delta=open?.delta??0
  const info=mode==='newly_found'&&ref&&[...options,...proposed].some(o=>o.key===ref)?targetInfo(book,ref):undefined
  const same=incoming.filter(m=>m.amount===amount&&m.happenedOn===date&&m.target===info?.target&&m.kind===info?.kind)
  const effect=chosen?chosen.amount:info&&amount?(info.kind==='in'?amount:-amount):0
  const adjustment=delta-effect
  const unsafeAdjustment=!!open&&attach&&!Number.isSafeInteger(adjustment)

  function inspect(e:FormEvent<HTMLFormElement>){
    e.preventDefault();setError('')
    if(unsafeAdjustment)return
    try{
      const link:Link|undefined=attach?{
        kind:mode,evidenceId:chosen?'transfer-'+chosen.id:asName(evidenceId),amount:chosen?chosen.amount:asMoney(value),happenedOn:date,
        target:mode==='recorded'?prior?.target??'':ref,movementId:mode==='recorded'?ref:undefined,
      }:undefined
      ensure(reason.trim(),'INCOMPLETE','Isi alasan pencocokan.')
      const next=structuredClone(book)
      if(open){
        const input={observationId:open.id,link,reason:reason.trim(),adjustment,withdraw:mode==='withdraw',confirmedDuplicate:repeat,
          shares:mode==='withdraw'?a.shares:partsOf(split)}
        reconcile(next,input,today)
        setReview({next,command:{kind:'reconcile',input},adjustment})
      }else{
        ensure(link,'INCOMPLETE')
        const input={accountId:id,link,reason:reason.trim(),confirmedDuplicate:repeat}
        matchEvidence(next,input,today)
        setReview({next,command:{kind:'match',input},adjustment:0})
      }
      e.currentTarget.closest('dialog')?.scrollTo(0,0)
    }catch(e){setError(messageOf(e))}
  }
  if(review){
    const next=source(review.next,id)
    const relevant=mode==='recorded'?prior?.target:info?.target??ref
    const row=billIndex(review.next).find(r=>r.bill.id===relevant)
    return <div className="stack">
      <div><h3>Periksa pencocokan</h3><p>{a.label}</p></div>
      <AllocationPreview a={a} next={next}/>
      {row&&<TotalLine label={'Sisa '+row.agreement.label} value={row.rest}/>}
      {chosen&&<p>Saldo {a.label} sudah termasuk kiriman {rupiah(chosen.amount)}. Kas tidak bertambah lagi.</p>}
      {info&&!row&&<TotalLine label="Sisa jadwal" value={info.rest-(amount??0)}/>}
      {open&&mode!=='withdraw'&&!!review.adjustment&&<TotalLine label="Penyesuaian lain" value={review.adjustment}/>}
      <p>{reason}</p>
      <label className="check"><input type="checkbox" checked={agree} onChange={e=>accept(e.target.checked)}/>
        Saya sudah memeriksa saldo dan bagian akhir.</label>
      <Problem error={error}/>
      <button className="primary" disabled={!agree||writing} onClick={()=>submit(()=>review.command,
        mode==='withdraw'?'Pengamatan ditarik':'Pencocokan tersimpan')}>{writing?'Menyimpan…':'Konfirmasi pencocokan'}</button>
      <button className="secondary" disabled={writing} onClick={()=>{setReview(undefined);accept(false)}}>Ubah isian</button>
    </div>
  }
  return <form className="stack" onSubmit={inspect}>
    <h3>{a.label}</h3>
    {open?<div className="stack subtle">
      <TotalLine label="Saldo tercatat" value={a.balance}/>
      <TotalLine label="Saldo bank" value={open.observedBalance}/>
      <div className="notice"><CircleAlert/>{difference(delta)}</div>
    </div>:<p>Untuk uang yang sudah tercermin dalam saldo {rupiah(a.balance)}. Saldo tidak akan berubah lagi.</p>}
    <label>Jenis pencocokan
      <select value={mode} onChange={e=>{setMode(e.target.value as Mode);choose('');setError('');setRepeat(false);setAdjust(false)}}>
        {open&&<option value="other">Penyesuaian saldo lain</option>}
        {transfers.length>0&&<option value="transfer">Kiriman yang sudah diterima</option>}
        <option value="opening">Sudah termasuk pembayaran awal</option>
        <option value="recorded">Sudah ada di riwayat</option>
        <option value="newly_found">Pembayaran berbeda yang belum dicatat</option>
        {open&&<option value="withdraw">Angka pengamatan salah</option>}
      </select>
    </label>
    {!!transfers.length&&mode!=='transfer'&&<p>Ada {transfers.length} kiriman ke rekening ini. Pilih kiriman yang sesuai jika uang sudah tiba.</p>}
    {mode==='transfer'?<>
      <label>Kiriman terkait
        <select value={ref} required onChange={e=>{choose(e.target.value);setAdjust(false)}}>
          <option value="">Pilih kiriman</option>
          {transfers.map(t=><option key={t.id} value={t.id}>{source(book,t.fromId).label} · {rupiah(t.amount)} · {formatDay(t.sentOn,true)}</option>)}
        </select>
      </label>
      <DayField label="Tanggal terima" value={date} min={chosen?.sentOn} max={today} onChange={setDate}/>
      <p>Saldo {a.label} sudah termasuk kiriman ini.</p>
    </>:attach&&<>
      <label>{mode==='recorded'?'Transaksi terkait':'Tagihan atau jadwal'}
        <select required value={ref} onChange={e=>{choose(e.target.value);setRepeat(false);setAdjust(false)}}>
          <option value="">Pilih catatan</option>
          {mode==='recorded'?incoming.map(m=>
            <option key={m.id} value={m.id}>{m.label} · {formatDay(m.happenedOn)} · {rupiah(m.amount)}</option>):
            options.map(o=><option key={o.key} value={o.key}>{o.name}</option>)}
          {proposed.map(o=><option key={o.key} value={o.key}>{o.schedule.label} · {formatDay(o.dueOn)} · {rupiah(o.rest)}</option>)}
        </select>
      </label>
      {mode==='opening'&&!options.length&&<small>Belum ada pembayaran awal. Jika ini transaksi lain, ubah jenis pencocokan.</small>}
      <AmountField label="Nilai bukti" value={value} onChange={v=>{setValue(v);setRepeat(false);setAdjust(false)}}/>
      <DayField label="Tanggal transaksi" value={date} max={today} onChange={v=>{setDate(v);setRepeat(false);setAdjust(false)}}/>
      <div>
        <TextField label="Kode bukti" value={evidenceId} onChange={v=>{setCode(v);setRepeat(false)}}/>
        <small>Buat nama unik untuk bukti ini. Jangan masukkan nomor rekening, PIN, atau sandi.</small>
      </div>
      {mode==='newly_found'?<>
        <p>Ini akan mengurangi sisa tagihan atau jadwal sekali.</p>
        {same.length>0&&<div className="notice">
          <label><input type="checkbox" required checked={repeat} onChange={e=>setRepeat(e.target.checked)}/>
            Sudah ada {same.length} transaksi serupa. Saya yakin ini bukti pembayaran lain.</label>
        </div>}
      </>:<p>Bukti hanya ditautkan. Sisa tagihan tidak dikurangi lagi.</p>}
    </>}
    {open&&mode!=='withdraw'&&<>
      <ShareFields account={a} balance={open.observedBalance} split={split} setSplit={setSplit} existingOnly/>
      {unsafeAdjustment?<Problem error="Penyesuaian terlalu besar. Periksa nilai bukti dan saldo bank."/>:attach&&adjustment!==0&&<label className="check notice">
        <input type="checkbox" checked={confirmAdjust} onChange={e=>setAdjust(e.target.checked)} required/>
        Saya akan menjelaskan penyesuaian lain sebesar {rupiah(adjustment)}.
      </label>}
    </>}
    {mode==='withdraw'&&<p>Pengamatan ditarik. Saldo tercatat dan semua bagian tetap sama.</p>}
    <TextField label="Alasan pencocokan" value={reason} onChange={setReason} long/>
    <Submit error={unsafeAdjustment?'':error} writing={writing} disabled={unsafeAdjustment}>Tinjau pencocokan</Submit>
  </form>
}

function AllocationPreview({a,next}:{a:Account,next:Account}){
  return <div className="subtle stack">
    <TotalLine label="Saldo sebelumnya" value={a.balance}/>
    <TotalLine label="Saldo akhir" value={next.balance}/>
    {next.shares.map(s=><div key={s.profileId}>
      <TotalLine label={profileName[s.profileId]} value={s.amount}/>
      <small>Sebelumnya {rupiah(shareOf(a,s.profileId)??0)}</small>
    </div>)}
    <TotalLine label="Belum dibagi" value={allocate(next.balance,next.shares).unassigned}/>
  </div>
}
