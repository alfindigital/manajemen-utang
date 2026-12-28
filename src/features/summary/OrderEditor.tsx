import {useLayoutEffect,useRef,useState} from 'react'
import {ArrowDown,ArrowUp} from 'lucide-react'
import {compare,type Simulation} from '../../domain/priority'
import {type Query} from '../../domain/projection'
import {billIndex} from '../../domain/bills'
import {needName} from './names'
import {formatDay} from '../../domain/day'
import {rupiah} from '../../domain/money'
import {useScreen,useSubmit} from '../../ui/context'
import {Problem} from '../../ui/Fields'

function Outcome({title,sim}:{title:string,sim:Simulation}){
  const gap=sim.firstGap
  const missing=gap&&sim.items.filter(i=>i.need.day===gap.day&&i.uncovered>0).map(i=>needName(i.need))
  return <div className="outcome">
    <strong>{title}</strong>
    {gap?<>
      <small>{formatDay(gap.day,true)}</small>
      <b className="negative money">Kurang {rupiah(gap.amount)}</b>
      <small>{missing?.join(', ')}</small>
    </>:<p>Semua terdanai. Sisa {rupiah(sim.free)}.</p>}
  </div>
}
export function OrderEditor({query}:{query:Query}){
  const {book,today}=useScreen()
  const {submit,error,writing}=useSubmit()
  const [keys,setKeys]=useState<string[]>()
  const [mode,setMode]=useState<'dated'|'suggested'|'custom'>(()=>compare(book,query).custom?'custom':'suggested')
  const [announcement,say]=useState('')
  const list=useRef<HTMLOListElement>(null)
  const positions=useRef(new Map<Element,number>())
  const keepFocus=useRef<HTMLElement|null>(null)
  const c=compare(book,query,keys)
  const {dated,suggested}=c
  const custom=c.custom??suggested
  const current=mode==='dated'?dated:mode==='suggested'?suggested:custom
  useLayoutEffect(()=>{
    if(keepFocus.current?.isConnected){
      keepFocus.current.focus({preventScroll:true})
      keepFocus.current.scrollIntoView({block:'nearest'})
    }
    keepFocus.current=null
    if(!list.current||matchMedia('(prefers-reduced-motion: reduce)').matches)return
    for(const row of list.current.children){
      const first=positions.current.get(row)
      if(first!==undefined)row.animate([{transform:`translateY(${first-row.getBoundingClientRect().top}px)`},{transform:'translateY(0px)'}],
        {duration:160,easing:'ease-out'})
    }
    positions.current.clear()
  },[keys])
  if(!current||!dated||!suggested||today!==query.today)return <div className="notice">Data perlu ditinjau lagi. Kembali ke Ringkasan untuk memperbarui hitungan.</div>
  const ordered=current.items.map(i=>i.need.key)
  function move(from:number,to:number){
    if(to<0||to>=ordered.length||!current)return
    if(document.activeElement instanceof HTMLElement&&list.current?.contains(document.activeElement))keepFocus.current=document.activeElement
    for(const row of list.current?.children??[])positions.current.set(row,row.getBoundingClientRect().top)
    const next=[...ordered]
    next.splice(to,0,...next.splice(from,1))
    say(`${needName(current.items[from].need)} di posisi ${to+1} dari ${ordered.length}.`)
    setKeys(next)
  }
  function edit(){
    if(!keys&&!c.custom)setKeys(ordered)
    setMode('custom')
  }
  const removedBills=new Map(c.removed.length?billIndex(book).map(r=>[r.bill.id,r]):[])
  const removed=c.removed.map(id=>{
    const row=removedBills.get(id)
    return row?needName({label:row.party.label,detail:row.agreement.label,installment:row.bill.number}):
      book.schedules.find(s=>s.id===id.split('@')[0])?.label
  }).filter(Boolean)
  return <div className="stack">
    <p>Kas yang dibagi {rupiah(c.projection.available!)}. Urutan ini hanya simulasi dan tidak mengubah jatuh tempo.</p>
    {c.stale&&<div className="notice"><div>
      Urutan lama perlu ditinjau. Hitungan memakai daftar terbaru.
      {c.added.length>0&&<div>Baru · {c.added.map(needName).join(', ')}</div>}
      {removed.length>0&&<div>Lunas atau keluar dari rentang · {removed.join(', ')}</div>}
    </div></div>}
    <div className="outcomes">
      <Outcome title="Sesuai tanggal" sim={dated}/>
      <Outcome title={mode==='custom'?'Pilihanmu':'Usulan'} sim={mode==='custom'?current:suggested}/>
    </div>
    <div className="segments">
      <button aria-pressed={mode==='dated'} onClick={()=>setMode('dated')}>Tanggal</button>
      <button aria-pressed={mode==='suggested'} onClick={()=>setMode('suggested')}>Usulan</button>
      <button aria-pressed={mode==='custom'} onClick={edit}>Atur sendiri</button>
    </div>
    {mode==='suggested'&&<small>Tunggakan tertua lebih dulu. Berikutnya, tagihan yang kamu tandai berdampak tinggi, lalu tanggal terdekat.</small>}
    <div className="sr-only" aria-live="polite">{announcement}</div>
    <ol className="ordered" ref={list}>
      {current.items.map(({need,cover,uncovered,reason},i)=><li key={need.key} className="ordered-item">
        <div className="line">
          <strong>{i+1}. {needName(need)}</strong><b className="money">{rupiah(need.remaining)}</b>
        </div>
        <small>{reason}{need.sourceId?' · '+book.accounts.find(a=>a.id===need.sourceId)?.label:''}</small>
        <div className="subtle">
          <div className="line"><span>Bisa disisihkan</span><b className="money">{rupiah(cover)}</b></div>
          {uncovered>0&&<div className="line negative"><span>Belum tertutup</span><b className="money">{rupiah(uncovered)}</b></div>}
        </div>
        {mode==='custom'&&<div className="actions">
          <button className="text-action" data-edit="" aria-disabled={i===0} onClick={()=>move(i,i-1)}><ArrowUp/>Naik<span className="sr-only"> {needName(need)}</span></button>
          <button className="text-action" data-edit="" aria-disabled={i===ordered.length-1} onClick={()=>move(i,i+1)}><ArrowDown/>Turun<span className="sr-only"> {needName(need)}</span></button>
        </div>}
      </li>)}
    </ol>
    <small>Alokasi sebagian tidak menjamin pihak lain menerima pembayaran sebagian. Periksa ketentuan tagihanmu.</small>
    <Problem error={error}/>
    <button className="primary" disabled={writing} onClick={()=>submit(()=>({kind:'saveOrder',input:{
      horizon:query.horizon,orderedKeys:ordered,basis:c.basis,
    }}),'Urutan disimpan. Saldo belum berubah.')}>{writing?'Menyimpan…':'Simpan urutan'}</button>
  </div>
}
