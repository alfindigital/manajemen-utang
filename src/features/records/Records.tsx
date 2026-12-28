import {useState} from 'react'
import {ArrowDownLeft,ArrowUpRight,ChevronRight,Plus,Search} from 'lucide-react'
import {billIndex,type BillRow} from '../../domain/bills'
import {type Direction} from '../../domain/model'
import {formatDay} from '../../domain/day'
import {rupiah,sum} from '../../domain/money'
import {useScreen} from '../../ui/context'
import {AgreementForm} from './AgreementForm'
import {Detail} from './Detail'
import {HistoryButton} from './History'

export function BillList({rows}:{rows:BillRow[]}){
  const {today,show}=useScreen()
  return <div className="rows">
    {rows.map(({bill,agreement,party,rest})=>{
      const out=agreement.direction==='payable'
      const Icon=out?ArrowUpRight:ArrowDownLeft
      return <div className="entry" key={bill.id}>
        <button className="row tap" onClick={()=>show('Detail tagihan',<Detail id={bill.id}/>)}>
          <span className="mini"><Icon/></span>
          <span className="grow"><strong>{party.label}</strong><small>{agreement.label} · Cicilan {bill.number} · {formatDay(bill.dueOn)}</small></span>
          <span className="money">{rupiah(rest)}<small>
            {bill.state==='cancelled'?'Dibatalkan':!rest?'Lunas':rest<bill.amount?'Sebagian':'Belum lunas'}
            {rest>0&&bill.dueOn<today&&<span className="negative"> · Terlambat</span>}
          </small></span>
          <ChevronRight/>
        </button>
      </div>
    })}
  </div>
}
export function Records(){
  const {book,show}=useScreen()
  const [dir,setDir]=useState<Direction>('payable')
  const [query,search]=useState('')
  const [filter,setFilter]=useState('active')
  const payable=dir==='payable',type=payable?'utang':'piutang'
  const rows=billIndex(book).filter(r=>r.agreement.direction===dir)
  const shown=rows.filter(r=>(filter==='all'||(filter==='active'?r.rest>0:r.rest===0))&&
    (r.party.label+' '+r.agreement.label).toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a,b)=>a.bill.dueOn.localeCompare(b.bill.dueOn))
  return <div className="stack">
    <div className="line"><h1>Catatan</h1>
      <button className="primary" onClick={()=>show('Tambah '+type,<AgreementForm initial={dir}/>)}><Plus/>Tambah {type}</button>
    </div>
    <div className="segments">
      <button aria-pressed={payable} onClick={()=>setDir('payable')}>Utang</button>
      <button aria-pressed={!payable} onClick={()=>setDir('receivable')}>Piutang</button>
    </div>
    <section className="panel stack">
      <div className="line records-heading">
        <div><small>{payable?'Sisa yang perlu dibayar':'Sisa yang perlu ditagih'}</small>
          <strong className="money big">{rupiah(sum(rows.map(r=>r.rest)))}</strong>
        </div>
        <HistoryButton/>
      </div>
      {rows.length?<div className="search-line">
        <label><span className="sr-only">Cari pihak atau judul</span><Search/>
          <input type="search" placeholder="Cari pihak atau judul" value={query} onChange={e=>search(e.target.value)}/>
        </label>
        <select aria-label="Status tagihan" value={filter} onChange={e=>setFilter(e.target.value)}>
          <option value="active">Belum lunas</option><option value="done">Selesai</option><option value="all">Semua</option>
        </select>
      </div>:<p>Belum ada {type}. Tambahkan tagihan pertama untuk melacak sisanya.</p>}
      {shown.length?<BillList rows={shown}/>:rows.length>0?<p>Tidak ada tagihan yang cocok dengan pilihan ini.</p>:null}
    </section>
  </div>
}
