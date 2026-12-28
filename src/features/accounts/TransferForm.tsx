import {useState,type FormEvent} from 'react'
import {ArrowLeftRight} from 'lucide-react'
import {useScreen,useSubmit} from '../../ui/context'
import {AmountField,DayField,Submit,TotalLine,TextField,asMoney} from '../../ui/Fields'
import {AccountSelect} from '../records/Terms'
import {sendTransfer,reverseTransfer,type TransferInput} from '../../domain/transfers'
import {type Book,type Transfer} from '../../domain/model'
import {rupiah} from '../../domain/money'
import {source,shareOf,accountsOf,pendingFor,available} from '../../domain/accounts'
import {messageOf} from '../../domain/errors'
import {formatDay} from '../../domain/day'
import {Reconcile} from './Reconcile'

function After({next,from,to}:{next:Book,from:string,to:string}){
  const {book,profile}=useScreen()
  return <div className="stack subtle">{[from,to].map(id=><div key={id}>
    <TotalLine label={source(book,id).label} value={shareOf(source(next,id),profile.id)!}/>
    <small>Sebelumnya {rupiah(shareOf(source(book,id),profile.id)!)}</small>
  </div>)}</div>
}
export function TransferForm(){
  const {book,today}=useScreen()
  const {submit,error,writing,setError}=useSubmit()
  const [fromId,setFrom]=useState('')
  const [toId,setTo]=useState('')
  const [text,setText]=useState('')
  const [sentOn,setSent]=useState(today)
  const [arrived,toggle]=useState(false)
  const [receivedOn,setReceived]=useState(today)
  const [preview,setPreview]=useState<{input:TransferInput,next:Book}>()
  function inspect(e:FormEvent<HTMLFormElement>){
    e.preventDefault()
    try{
      const input={fromId,toId,sentOn,amount:asMoney(text),receivedOn:arrived?receivedOn:undefined}
      const next=structuredClone(book)
      sendTransfer(next,input,today)
      setError('')
      setPreview({input,next})
    }catch(e){setError(messageOf(e))}
  }
  if(preview)return <form className="stack" onSubmit={e=>{
    e.preventDefault()
    void submit(()=>({kind:'sendTransfer',input:preview.input}),'Perpindahan tercatat')
  }}>
    <h3>{source(book,fromId).label} → {source(book,toId).label}</h3>
    <TotalLine label={arrived?'Sudah diterima':'Dalam perjalanan'} value={preview.input.amount}/>
    <After next={preview.next} from={fromId} to={toId}/>
    <p>{arrived?'Total kas tidak berubah.':'Saldo tujuan belum bertambah. Catat penerimaan setelah uang tiba.'} Biaya bank dicatat terpisah.</p>
    <Submit writing={writing} error={error}>Konfirmasi perpindahan</Submit>
    <button type="button" className="secondary" onClick={()=>setPreview(undefined)}>Ubah isian</button>
  </form>
  return <form className="stack" onSubmit={inspect}>
    <div className="info">Gunakan setelah kamu memindahkan uang sendiri. Aplikasi hanya mencatat.</div>
    <AccountSelect label="Rekening asal" value={fromId} onChange={id=>{setFrom(id);if(id===toId)setTo('')}}/>
    <AccountSelect label="Rekening tujuan" value={toId} onChange={setTo} except={fromId}/>
    <AmountField label="Nominal kiriman" value={text} onChange={setText}/>
    <DayField label="Tanggal kirim" value={sentOn} max={today} onChange={setSent}/>
    <label>Status kiriman
      <select value={arrived?'yes':'no'} onChange={e=>toggle(e.target.value==='yes')}>
        <option value="no">Masih dalam perjalanan</option><option value="yes">Sudah diterima</option>
      </select>
    </label>
    {arrived&&<DayField label="Tanggal terima" value={receivedOn} min={sentOn} max={today} onChange={setReceived}/>}
    <Submit writing={writing} error={error}>Tinjau perpindahan</Submit>
  </form>
}
export function Transfers(){
  const {book,profile,show}=useScreen()
  const rows=book.transfers.filter(t=>t.profileId===profile.id).reverse()
  if(accountsOf(book).length<2&&!rows.length)return null
  return <section className="panel stack">
    <h2>Perpindahan</h2>
    <button className="secondary" onClick={()=>show('Catat perpindahan',<TransferForm/>)}><ArrowLeftRight/>Catat perpindahan</button>
    {rows.length>0&&<div className="rows">{rows.map(t=><div className="entry" key={t.id}>
      <button className="row tap" onClick={()=>show('Detail perpindahan',<TransferDetail t={t}/>)}>
        <span className="grow">{source(book,t.fromId).label} → {source(book,t.toId).label}
          <small>{formatDay(t.sentOn)} · {t.state==='received'?'Sudah diterima':t.state==='reversed'?'Dibatalkan':'Dalam perjalanan'}</small></span>
        <span className="money">{rupiah(t.amount)}</span>
      </button>
    </div>)}</div>}
  </section>
}
function TransferDetail({t}:{t:Transfer}){
  const {book,today,show,profile}=useScreen()
  const {submit,error,writing,setError}=useSubmit()
  const [date,setDate]=useState(today)
  const [reason,setReason]=useState('')
  const [preview,review]=useState<Book>()
  const [previewError,report]=useState('')
  const to=source(book,t.toId)
  const waiting=t.state==='in_transit'
  const before=shareOf(to,profile.id)!
  const canReceive=Number.isSafeInteger(to.balance+t.amount)&&Number.isSafeInteger(available(book)+t.amount)
  return <div className="stack">
    <div><h3>{source(book,t.fromId).label} → {to.label}</h3>
      <p>Dikirim {formatDay(t.sentOn,true)}</p>
      {t.receivedOn&&<p>Diterima {formatDay(t.receivedOn,true)}</p>}
      <strong className="money big">{rupiah(t.amount)}</strong>
    </div>
    {waiting&&!preview&&<>
      {!pendingFor(book,to.id)&&(!canReceive?<div role="alert">
        Saldo setelah penerimaan terlalu besar untuk dihitung tepat. Periksa nilai kiriman dan saldo tujuan.
      </div>:<form className="stack" onSubmit={e=>{
        e.preventDefault()
        void submit(()=>({kind:'receiveTransfer',id:t.id,day:date}),'Kiriman diterima')
      }}>
        <DayField label="Tanggal terima" value={date} min={t.sentOn} max={today} onChange={setDate}/>
        <p>Bagian rekening tujuan naik dari {rupiah(before)} menjadi {rupiah(before+t.amount)}.</p>
        <Submit error={error} writing={writing}>Catat sudah diterima</Submit>
      </form>)}
      <button className="secondary" onClick={()=>show('Cocokkan kiriman',<Reconcile id={to.id} transfer={t.id}/>)}>Saldo sudah termasuk kiriman ini</button>
    </>}
    {t.state!=='reversed'&&<details>
      <summary>Batalkan pencatatan</summary>
      <form className="stack" onSubmit={e=>{
        e.preventDefault()
        if(preview){void submit(()=>({kind:'reverseTransfer',id:t.id,reason}),'Pencatatan perpindahan dibatalkan');return}
        try{const next=structuredClone(book);reverseTransfer(next,t.id,reason,today);review(next);setError('');report('')}catch(e){report(messageOf(e))}
      }}>
        <p>Periksa kedua saldo bank. Pembatalan ini mengoreksi catatan saja.</p>
        <TextField label="Alasan koreksi" value={reason} onChange={v=>{setReason(v);review(undefined);report('')}} long/>
        {preview&&<After next={preview} from={t.fromId} to={t.toId}/>}
        <Submit writing={writing} error={preview?error:previewError}>{preview?'Konfirmasi pembatalan':'Periksa dampak'}</Submit>
      </form>
    </details>}
    {t.state==='reversed'&&<p>Pencatatan perpindahan dibatalkan.</p>}
  </div>
}
