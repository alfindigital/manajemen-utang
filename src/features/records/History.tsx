import {useState} from 'react'
import {History as HistoryIcon} from 'lucide-react'
import {formatDay} from '../../domain/day'
import {rupiah} from '../../domain/money'
import {useScreen} from '../../ui/context'
import {signed} from '../../domain/corrections'
import {Correction} from './Correction'
import {EvidenceButton} from '../accounts/Reconcile'

const labels:Record<string,string>={
  saveAgreement:'Tagihan dibuat',reviseBill:'Tagihan diperbarui',saveSchedule:'Jadwal dibuat',
  reviseOccurrence:'Kejadian diubah',reviseSeries:'Rangkaian diubah',correctMovement:'Transaksi dikoreksi',
  saveAccount:'Rekening dibuat',allocate:'Pembagian saldo diubah',settle:'Transaksi terkait tagihan',
  recordCash:'Arus kas dicatat',reconcile:'Saldo dicocokkan',observe:'Saldo diperiksa',match:'Bukti dicocokkan',
  saveOrder:'Urutan bayar disimpan',sendTransfer:'Perpindahan dicatat',receiveTransfer:'Kiriman diterima',
  reverseTransfer:'Perpindahan dibatalkan',
}
export function HistoryButton({target}:{target?:string}){
  const {show}=useScreen()
  return <button className="secondary" onClick={()=>show('Riwayat',<History target={target}/>)}><HistoryIcon/>Riwayat</button>
}
export function History({target}:{target?:string}){
  const {book,profile,show}=useScreen()
  const [limit,more]=useState(30)
  const rows=book.movements.filter(m=>m.profileId===profile.id&&(!target||m.target===target||m.reminder===target)).reverse()
  const reversed=new Set(rows.map(m=>m.reversesId))
  const changes=book.changes.filter(c=>c.profileId===profile.id&&labels[c.kind]&&(!target||c.affectedIds.includes(target))).reverse()
  const [tab,select]=useState<'cash'|'changes'>('cash')
  return <div className="stack">
    <EvidenceButton target={target}/>
    {book.matches.some(m=>m.profileId===profile.id&&(!target||target===m.target))&&<details>
      <summary>Bukti terkait</summary>
      {book.matches.filter(m=>m.profileId===profile.id&&(!target||target===m.target)).map(m=><div className="entry" key={m.id}>
        <div className="line"><strong>{m.evidenceId}</strong><span>{rupiah(m.amount)}</span></div>
        <small>{formatDay(m.happenedOn,true)} · {m.reason}</small>
      </div>)}
    </details>}
    <div className="segments">
      <button aria-pressed={tab==='cash'} onClick={()=>select('cash')}>Transaksi</button>
      <button aria-pressed={tab==='changes'} onClick={()=>select('changes')}>Perubahan</button>
    </div>
    {tab==='cash'?<div className="rows">
      {!rows.length&&<p>Belum ada transaksi yang dicatat.</p>}
      {rows.slice(0,limit).map(m=><article key={m.id} className="entry">
        <div className="line"><strong>{m.label}</strong><b className="money">{rupiah(signed(m))}</b></div>
        <small>{formatDay(m.happenedOn,true)} · {book.accounts.find(a=>a.id===m.accountId)?.label}</small>
        <small>{m.reversesId?'Pembalikan':reversed.has(m.id)?'Sudah dikoreksi':m.replacesId?'Pengganti':m.kind==='in'?'Uang masuk':'Uang keluar'}
          {m.balanceEffect==='covered'?' · Termasuk saldo':''}</small>
        {m.reason&&<p>{m.reason}</p>}
        {!m.transferId&&!m.reversesId&&!reversed.has(m.id)&&<button className="text-action" onClick={()=>show('Koreksi transaksi',<Correction original={m}/>)}>Koreksi</button>}
      </article>)}
    </div>:<div className="rows">
      {!changes.length&&<p>Belum ada perubahan.</p>}
      {changes.slice(0,limit).map(c=><article className="entry" key={c.operationId}>
        <strong>{labels[c.kind]}</strong>
        <small>{new Date(c.createdAt).toLocaleString('id-ID',{timeZone:book.timeZone,dateStyle:'medium',timeStyle:'short'})}</small>
        {c.reason&&<p>{c.reason}</p>}
      </article>)}
    </div>}
    {(tab==='cash'?rows:changes).length>limit&&<button className="secondary" onClick={()=>more(limit+30)}>Lihat lagi</button>}
  </div>
}
