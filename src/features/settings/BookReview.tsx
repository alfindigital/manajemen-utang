import {CalendarCheck2} from 'lucide-react'
import {type Book,profileName} from '../../domain/model'
import {formatDay} from '../../domain/day'
import {rupiah} from '../../domain/money'
import {describeBook} from '../../application/backup'
import {TotalLine} from '../../ui/Fields'

export const when=(time:string,zone:string)=>new Intl.DateTimeFormat('id-ID',{
  timeZone:zone,day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',timeZoneName:'short',
}).format(new Date(time))

export function BookReview({book,exportedAt}:{book:Book,exportedAt?:string}){
  return <div className="stack book-review">
    {exportedAt&&<div className="info"><CalendarCheck2/><span>Dibuat {when(exportedAt,book.timeZone)}</span></div>}
    <small>Catatan diperbarui {when(book.updatedAt,book.timeZone)}</small>
    {describeBook(book).map(s=><section className="subtle stack" key={s.id}>
      <div><h3>{profileName[s.id]}</h3><small>{s.billCount} tagihan · {s.movementCount} transaksi</small></div>
      <TotalLine label="Sisa utang" value={s.debt}/>
      <TotalLine label="Sisa piutang" value={s.receivable}/>
      <TotalLine label="Saldo tercatat" value={s.allocation}/>
      {!!s.accounts.length&&<details>
        <summary>Pembagian {s.accounts.length} rekening</summary>
        {s.accounts.map((a,i)=><TotalLine key={i} label={a.name+(a.pending?' · perlu dicocokkan':'')} value={a.share}/>)}
      </details>}
      {s.accounts.some(a=>a.pending)&&<small className="negative">Ada saldo yang perlu dicocokkan.</small>}
      <div><small>Pembayaran atau penerimaan terakhir</small>
        <p>{s.lastPayment?`${s.lastPayment.label} · ${rupiah(s.lastPayment.amount)} · ${formatDay(s.lastPayment.happenedOn,true)}`:'Belum ada'}</p>
      </div>
      {s.lastMovement&&s.lastMovement!==s.lastPayment&&<div><small>Transaksi terakhir</small>
        <p>{s.lastMovement.label} · {rupiah(s.lastMovement.amount)} · {formatDay(s.lastMovement.happenedOn,true)}</p>
      </div>}
    </section>)}
  </div>
}
