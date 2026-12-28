import {useState,type FormEvent} from 'react'
import {correctMovement,type CorrectionInput} from '../../domain/corrections'
import {type Movement,type Book} from '../../domain/model'
import {messageOf} from '../../domain/errors'
import {rupiah} from '../../domain/money'
import {formatDay} from '../../domain/day'
import {accountsOf,shareOf} from '../../domain/accounts'
import {useScreen,useSubmit} from '../../ui/context'
import {AmountField,DayField,TextField,Submit,TotalLine,asMoney} from '../../ui/Fields'
import {AccountSelect} from './Terms'
import {targetInfo} from '../../domain/settlement'

export function Correction({original:m}:{original:Movement}){
  const {book,profile,today}=useScreen()
  const {error,setError,writing,submit}=useSubmit()
  const [cancel,setCancel]=useState(false)
  const [text,setText]=useState(String(m.amount))
  const [accountId,choose]=useState(m.accountId)
  const [date,setDate]=useState(m.happenedOn)
  const [reason,setReason]=useState('')
  const [reviewedBalance,setReviewed]=useState(false)
  const linked=m.balanceEffect==='covered'||book.matches.some(link=>link.movementId===m.id)
  const [review,setReview]=useState<{input:CorrectionInput,next:Book}>()
  function inspect(e:FormEvent<HTMLFormElement>){
    e.preventDefault()
    setError('')
    try{
      const input={id:m.id,reason:reason.trim(),reviewedBalance,replacement:cancel?undefined:{accountId,happenedOn:date,amount:asMoney(text)}}
      const next=structuredClone(book)
      correctMovement(next,input,today)
      setReview({input,next})
    }catch(e){setError(messageOf(e))}
  }
  const original=book.accounts.find(a=>a.id===m.accountId)!
  return <div className="stack">
    <div><h3>{m.label}</h3><p>{formatDay(m.happenedOn,true)} · {original.label}</p>
      <TotalLine label="Nominal awal" value={m.amount}/>
    </div>
    {review?<form className="stack" onSubmit={e=>{e.preventDefault();void submit(()=>({kind:'correctMovement',input:review.input}),'Koreksi tersimpan')}}>
      <div className="subtle stack">
        {review.input.replacement?<TotalLine label="Nominal pengganti" value={review.input.replacement.amount}/>:<strong>Batalkan pencatatan</strong>}
        {accountsOf(review.next).filter(a=>a.id===m.accountId||a.id===review.input.replacement?.accountId).map(a=>
          <TotalLine key={a.id} label={a.label+' sesudah'} value={shareOf(a,profile.id)!}/>)}
        {m.target&&!m.target.includes('@')&&<TotalLine label="Sisa tagihan" value={targetInfo(review.next,m.target).rest}/>}
      </div>
      <p>{reason}</p><p>Koreksi hanya mengubah catatan. Tidak ada uang yang dipindahkan oleh aplikasi.</p>
      <Submit error={error} writing={writing}>Konfirmasi koreksi</Submit>
      <button type="button" className="secondary" onClick={()=>setReview(undefined)}>Ubah isian</button>
    </form>:<form className="stack" onSubmit={inspect}>
      <label className="check"><input type="checkbox" checked={cancel} onChange={e=>setCancel(e.target.checked)}/>Batalkan pencatatan</label>
      {!cancel&&<>
        <AmountField label="Nominal pengganti" value={text} onChange={setText}/>
        <AccountSelect value={accountId} onChange={choose} disabled={m.balanceEffect==='covered'}/>
        <DayField label="Tanggal transaksi" value={date} max={today} onChange={setDate}/>
      </>}
      <TextField label="Alasan koreksi" value={reason} onChange={setReason} long/>
      {m.balanceEffect==='covered'&&<div className="notice">Sejumlah {rupiah(m.amount)} sudah termasuk dalam saldo. Periksa lagi saldo bank sebelum mengoreksi.</div>}
      {linked&&<label className="check"><input type="checkbox" required checked={reviewedBalance} onChange={e=>setReviewed(e.target.checked)}/>Saya sudah memeriksa saldo bank dan bukti terkait.</label>}
      <Submit error={error} writing={writing}>Tinjau koreksi</Submit>
    </form>}
  </div>
}
