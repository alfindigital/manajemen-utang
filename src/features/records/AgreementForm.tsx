import {useState,type FormEvent} from 'react'
import {ArrowLeft,Plus,Trash2,ArrowRight} from 'lucide-react'
import {type Bill,type Direction,uid} from '../../domain/model'
import {messageOf} from '../../domain/errors'
import {type BillInput,previewRevision,validateBill} from '../../domain/bills'
import {formatDay,monthDay,validDay} from '../../domain/day'
import {sum} from '../../domain/money'
import {useScreen,useSubmit} from '../../ui/context'
import {AmountField,DayField,Submit,TextField,TotalLine,asDate,asMoney,asName} from '../../ui/Fields'
import {PartFields,readParts,Terms,termsOf,termsValue} from './Terms'

const text=(n?:number)=>n===undefined?'':String(n)
function draft(day:string,bill?:Bill){
  const {principal,interest,fees}=bill?.parts??{}
  return {key:uid(),amount:text(bill?.amount),dueOn:bill?.dueOn??day,openingPaid:text(bill?.openingPaid),
    parts:{principal:text(principal),interest:text(interest),fees:text(fees)},...termsOf(bill)}
}
type Draft=ReturnType<typeof draft>

export function AgreementForm({initial='payable',existing}:{initial?:Direction,existing?:Bill}){
  const {book,profile,today}=useScreen()
  const {submit,error,setError,writing}=useSubmit()
  const [direction,setDir]=useState<Direction>(initial)
  const [partyId,pickParty]=useState('')
  const [partyName,setName]=useState('')
  const [label,setLabel]=useState('')
  const [reason,setReason]=useState('')
  const [rows,setRows]=useState(()=>[draft(today,existing)])
  const [review,setReview]=useState<BillInput[]>()
  const [revisedRest,setRevisedRest]=useState<number>()
  const parties=book.parties.filter(p=>p.profileId===profile.id)
  const party=parties.find(p=>p.id===partyId)?.label??partyName
  const out=direction==='payable'
  const line=out?'Kamu membayar':'Kamu menerima dari'
  function change(i:number,patch:Partial<Draft>){
    setRows(rows.map((r,n)=>i===n?{...r,...patch}:r))
  }
  function append(){
    const last=rows.at(-1)!
    const due=validDay(rows[0].dueOn)?monthDay(rows[0].dueOn,rows.length):today
    setRows([...rows,{...last,dueOn:due,key:uid(),openingPaid:''}])
  }
  function inspect(e:FormEvent<HTMLFormElement>){
    e.preventDefault()
    setError('')
    let n=0
    const form=e.currentTarget
    try{
      if(!existing){asName(party);asName(label)}
      const values=rows.map((r,i)=>{
        n=i
        const value={amount:asMoney(r.amount),dueOn:asDate(r.dueOn),openingPaid:r.openingPaid?asMoney(r.openingPaid,true):0,
          parts:readParts(r.parts),...termsValue(out?r:termsOf())}
        validateBill(book,value,direction)
        return value
      })
      sum(values.map(v=>v.amount))
      if(existing)setRevisedRest(previewRevision(book,existing.id,values[0],reason).rest)
      setReview(values)
      form.closest('dialog')?.scrollTo(0,0)
    }catch(e){
      setError((rows.length>1?`Cicilan ${n+1}. `:'')+messageOf(e))
      const group=form.querySelectorAll('fieldset')[n]
      const detail=group?.querySelector('details')
      if(detail && messageOf(e).includes('Rincian'))detail.open=true
      const invalid=group?.querySelector<HTMLInputElement>('input[aria-invalid="true"]')
      const first=invalid??group?.querySelector<HTMLInputElement>(detail?.open?'details input':'input[inputmode=numeric]')
      first?.focus()
    }
  }
  if(review)return <form className="stack" onSubmit={e=>{
    e.preventDefault()
    if(existing)void submit(()=>({kind:'reviseBill',id:existing.id,bill:review[0],reason:reason.trim()}),'Tagihan diperbarui')
    else void submit(()=>({kind:'saveAgreement',input:{partyId:partyId||undefined,party:asName(party),direction,label:asName(label),bills:review}}),
      out?'Utang tersimpan':'Piutang tersimpan')
  }}>
    <div><h3>Periksa tagihan</h3><p>{existing?'Perubahan tagihan resmi':`${line} ${party} untuk ${label}.`}</p></div>
    <div className="rows">{review.map((r,i)=><div className="entry" key={rows[i].key}>
      <TotalLine label={`${existing?.number??i+1} · ${formatDay(r.dueOn,true)}`} value={r.amount}/>
      {existing&&existing.openingPaid!==r.openingPaid&&<TotalLine label="Pembayaran awal sebelumnya" value={existing.openingPaid}/>}
      {(existing||r.openingPaid>0)&&<TotalLine label="Sudah terbayar saat mulai" value={r.openingPaid}/>}
      {r.sourceId&&<small>Wajib dari {book.accounts.find(a=>a.id===r.sourceId)?.label}</small>}
      {r.impact==='high'&&<small>Dampak tinggi {r.impactNote}</small>}
    </div>)}</div>
    <div className="subtle">
      <TotalLine label="Total resmi" value={sum(review.map(r=>r.amount))}/>
      <TotalLine label="Sisa" value={revisedRest??sum(review.map(r=>r.amount-r.openingPaid))}/>
    </div>
    <p>Saldo tetap. Catat uang yang benar-benar berpindah secara terpisah.</p>
    <Submit error={error} writing={writing}>{existing?'Simpan perubahan':out?'Simpan utang':'Simpan piutang'}</Submit>
    <button type="button" className="text-action" disabled={writing} onClick={()=>{setReview(undefined);setError('')}}><ArrowLeft/>Periksa lagi</button>
  </form>
  return <form className="stack" onSubmit={inspect}>
    {!existing&&<>
      <label>Arah uang
        <select value={direction} onChange={e=>setDir(e.target.value as Direction)}>
          <option value="payable">Aku harus membayar</option>
          <option value="receivable">Aku akan menerima</option>
        </select>
      </label>
      {parties.length>0&&<label>Pilih pihak
        <select value={partyId} onChange={e=>pickParty(e.target.value)}>
          <option value="">Pihak baru</option>{parties.map((p,i)=><option key={p.id} value={p.id}>{p.label} · {i+1}</option>)}
        </select>
      </label>}
      {!partyId&&<TextField label="Nama pihak" value={partyName} onChange={setName}/>}
      {party.trim()&&<small>{line} {party}.</small>}
      <TextField label="Judul catatan" value={label} onChange={setLabel}/>
    </>}
    {rows.map((r,i)=><fieldset key={r.key} className="stack term-group">
      <legend>{existing?`Tagihan ${existing.number}`:`Cicilan ${i+1}`}</legend>
      <DayField label="Jatuh tempo" value={r.dueOn} onChange={dueOn=>change(i,{dueOn})}/>
      <AmountField label="Total tagihan resmi" value={r.amount} onChange={amount=>change(i,{amount})}/>
      <PartFields parts={r.parts} change={parts=>change(i,{parts})}/>
      <div>
        <AmountField label="Sudah terbayar saat mulai (opsional)" value={r.openingPaid} optional onChange={openingPaid=>change(i,{openingPaid})}/>
        <small>{existing?'Koreksi ini hanya mengubah sisa tagihan. Saldo dan bukti yang ditautkan tetap sama.':'Hanya isi jika sudah termasuk dalam saldo awal.'}</small>
      </div>
      {out&&<Terms value={r} onChange={v=>change(i,v)}/>}
      {rows.length>1&&<button type="button" className="text-action negative" onClick={()=>setRows(rows.filter(x=>x.key!==r.key))}><Trash2/>Hapus cicilan {i+1}</button>}
    </fieldset>)}
    {existing?<TextField label="Alasan perubahan" value={reason} onChange={setReason} long/>:
      <button type="button" className="secondary" onClick={append}><Plus/>Tambah cicilan</button>}
    <Submit error={error} writing={writing}>Tinjau tagihan<ArrowRight/></Submit>
  </form>
}
