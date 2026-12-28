import {useState,type FormEvent} from 'react'
import {ArrowLeft,ArrowRight} from 'lucide-react'
import {profileName,type Movement} from '../../domain/model'
import {accountsOf,shareOf,source} from '../../domain/accounts'
import {add,rupiah} from '../../domain/money'
import {formatDay} from '../../domain/day'
import {ensure,messageOf} from '../../domain/errors'
import {prepareMovement,isSimilar,targetInfo,type CashInput,type PaymentInput} from '../../domain/settlement'
import {useScreen,useSubmit} from '../../ui/context'
import {AmountField,DayField,TextField,TotalLine,asName,asMoney,Submit,Problem} from '../../ui/Fields'
import {AccountSelect} from './Terms'
import {Allocation} from '../accounts/Allocation'
import {Reconcile} from '../accounts/Reconcile'
import {pendingFor} from '../../domain/accounts'

type Props={target?:string,kind?:Movement['kind'],agreementId?:string}
type Summary={move:Movement,duplicate:boolean,input:CashInput|PaymentInput,before:number,after:number}

export function PaymentReview({target,kind='out',agreementId}:Props){
  const {book,profile,today,show}=useScreen()
  const {error,setError,submit,writing}=useSubmit()
  // A completed occurrence disappears on commit, before the sheet unmounts.
  // Keep the displayed snapshot. prepareMovement rechecks the live book on save.
  const [info]=useState(()=>target?targetInfo(book,target):undefined)
  const agreement=book.agreements.find(a=>a.id===agreementId)
  const accounts=accountsOf(book)
  const direction=info?.kind??kind
  const out=direction==='out'
  const [accountId,choose]=useState(info?.sourceId??(accounts.length===1?accounts[0].id:''))
  const [date,setDate]=useState(today)
  const [value,setValue]=useState(info?String(info.rest):'')
  const [label,setName]=useState(agreement?.label??'')
  const [review,setReview]=useState<Summary>()
  const [different,confirmDuplicate]=useState(false)
  const [checked,setChecked]=useState(false)
  const account=accounts.find(a=>a.id===accountId)
  const detail=info?info.party+' · '+info.name:agreement?agreement.label:out?'Pengeluaran langsung':'Penerimaan langsung'

  function inspect(e:FormEvent<HTMLFormElement>){
    e.preventDefault()
    setError('')
    try{
      const amount=asMoney(value)
      const input=target?{target,amount,accountId,happenedOn:date}:{accountId,happenedOn:date,amount,kind,label:asName(label),agreementId}
      ensure(!pendingFor(book,accountId),'RECONCILIATION_REQUIRED')
      const move=prepareMovement(book,input,today)
      const before=shareOf(source(book,accountId),profile.id)!
      const after=add(before,out?-amount:amount)
      ensure(after>=0,'INSUFFICIENT_FUNDS',`Bagian rekening hanya ${rupiah(before)}. Periksa saldo atau pilih rekening lain.`)
      setReview({move,input,duplicate:isSimilar(book,move),before,after})
      e.currentTarget.closest('dialog')?.scrollTo(0,0)
    }catch(err){
      setError(messageOf(err))
      e.currentTarget.querySelector<HTMLInputElement>('input[inputmode=numeric]')?.focus()
    }
  }
  if(!accounts.length)return <div className="stack">
    <p>Tambahkan rekening untuk mencatat uang yang sudah berpindah. Untuk kas tunai, kamu bisa membuat rekening Tunai.</p>
    <button className="primary" onClick={()=>show('Tambah rekening',<Allocation/>)}>Tambah rekening</button>
  </div>
  if(review)return <div className="stack">
    <div><small>{profileName[profile.id]} · {formatDay(date,true)}</small>
      <h3>{detail}</h3>
    </div>
    <div className="subtle stack">
      {info&&<>
        <TotalLine label="Nilai awal" value={info.total}/>
        <TotalLine label={out?'Sudah dibayar':'Sudah diterima'} value={info.total-info.rest}/>
      </>}
      <TotalLine label={out?'Keluar sekarang':'Masuk sekarang'} value={review.move.amount}/>
      {info&&<TotalLine label="Sisa sesudahnya" value={info.rest-review.move.amount}/>}
    </div>
    <div>
      <h3>{account?.label}</h3>
      <TotalLine label="Bagian sebelum" value={review.before}/>
      <TotalLine label="Bagian sesudah" value={review.after}/>
    </div>
    {review.duplicate&&<label className="check notice">
      <input type="checkbox" checked={different} onChange={e=>confirmDuplicate(e.target.checked)}/>
      Ada transaksi serupa. Saya sudah memastikan ini transaksi yang berbeda.
    </label>}
    <p>Hanya mencatat transaksi yang sudah terjadi. Uang tidak dikirim melalui aplikasi ini.</p>
    <Problem error={error}/>
    <button className="primary" disabled={writing||review.duplicate&&!different} onClick={()=>submit(()=>{
      const input=review.input
      return 'target' in input?{kind:'settle',input:{...input,confirmedDuplicate:different}}:
        {kind:'recordCash',input:{...input,confirmedDuplicate:different}}
    },out?'Pembayaran tercatat':'Uang masuk tercatat')}>{writing?'Menyimpan…':'Konfirmasi pencatatan'}</button>
    <button className="text-action" onClick={()=>{setReview(undefined);setError('');confirmDuplicate(false)}} disabled={writing}><ArrowLeft/>Ubah isian</button>
  </div>
  return <form className="stack" onSubmit={inspect}>
    <div><h3>{detail}</h3>
      {info&&<p>Sisa {rupiah(info.rest)} · Jatuh tempo {formatDay(info.dueOn,true)}</p>}
    </div>
    {!target&&<TextField label="Keterangan" value={label} onChange={setName}/>}
    <AccountSelect value={accountId} onChange={choose} disabled={!!info?.sourceId}/>
    {account&&<button type="button" className="text-action" onClick={()=>show('Cocokkan saldo',<Reconcile id={accountId} target={target}/>)}>
      {pendingFor(book,accountId)?'Cocokkan saldo dahulu':'Sudah termasuk saldo? Tautkan bukti'}
    </button>}
    {info?.sourceId&&<small>Rekening ini wajib untuk tagihan tersebut. Ubah sumber di detail bila perlu.</small>}
    <AmountField label={out?'Nominal dibayar':'Nominal diterima'} value={value} onChange={setValue}/>
    <DayField label="Tanggal transaksi" value={date} max={today} onChange={v=>{setDate(v);setChecked(false)}}/>
    {date<today&&<label className="check"><input type="checkbox" checked={checked} onChange={e=>setChecked(e.target.checked)} required/>
      Saldo tercatat belum memperhitungkan transaksi ini.</label>}
    <Submit error={error} writing={writing}>Tinjau transaksi<ArrowRight/></Submit>
  </form>
}
