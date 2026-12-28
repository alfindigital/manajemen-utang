import {ArrowRight,CalendarDays,CheckCircle2,CircleAlert,Wallet} from 'lucide-react'
import {formatDay,dayIn} from '../../domain/day'
import {rupiah} from '../../domain/money'
import {accountsOf} from '../../domain/accounts'
import {type Projection} from '../../domain/projection'
import {useScreen} from '../../ui/context'
import {Reconcile} from '../accounts/Reconcile'
import {AgreementForm} from '../records/AgreementForm'
import {PaymentReview} from '../records/PaymentReview'
import {DailyDetail} from './DailyDetail'
import {AccountWarning} from './AccountWarning'
import {OrderEditor} from './OrderEditor'
import {basisFor} from '../../domain/priority'
import {CashChart} from './CashChart'
import {needName} from './names'
import './summary.css'

const missing={accounts:'saldo rekening',income:'jadwal uang masuk',expenses:'pengeluaran rutin',bills:'tagihan'}
export function CashSummary({projection:p}:{projection:Projection}){
  const {book,today,visit,show,demo}=useScreen()
  const gap=p.firstGap
  const trigger=p.rows.find(r=>r.day===gap?.day)
  const now=gap?.day===today
  const blocked=book.accounts.filter(a=>p.blocked.includes(a.id))
  const incomplete=p.pending.length>0
  const known=p.available!==null
  const promise=demo&&known&&p.reminders.find(r=>r.schedule.kind==='promise')
  const saved=book.orders.find(o=>o.profileId===p.query.profileId&&o.horizon===p.query.horizon)
  return <section className="panel cash-summary">
    <div className="line cash-meta">
      <span><Wallet/>{known?'Kas tersedia':'Kecukupan kas'}</span>
      {known&&<b className="money">{rupiah(p.available!)}</b>}
    </div>
    {p.asOf&&<small>Saldo diperiksa {formatDay(dayIn(book.timeZone,new Date(p.asOf)))}
      {accountsOf(book).length>1?' · paling awal':''}</small>}
    <div className="answer">
      {blocked.length>0?<>
        <h2><CircleAlert/>Saldo perlu dicocokkan</h2>
        <p>Urutan bayar dan hitungan kas menunggu konfirmasi saldo. Jatuh tempo tetap bisa dilihat.</p>
        {blocked.map(a=><button className="text-action" key={a.id} onClick={()=>show('Cocokkan saldo',<Reconcile id={a.id}/>)}>Cocokkan {a.label}<ArrowRight/></button>)}
      </>:incomplete?<>
        <h2>Lengkapi catatan dulu</h2>
        <p>Periksa {missing[p.pending[0]]} agar hitungannya lengkap. Masih ada {p.pending.length} langkah.</p>
        <button className="primary" onClick={()=>visit('steps')}>Lanjutkan pengisian<ArrowRight/></button>
      </>:gap&&trigger?<>
        <div className="cash-date negative"><CircleAlert/>{now?'Hari ini · ':''}{formatDay(gap.day,true)}</div>
        <h2 className="money big negative">Kas kurang {rupiah(gap.amount)}</h2>
        <p>Tersedia <b>{rupiah(gap.availableBefore)}</b> dari kebutuhan <b>{rupiah(trigger.need)}</b>.</p>
        <ul className="triggers">
          {trigger.items.slice(0,3).map(n=><li key={n.key} className="line">
            <span>{needName(n)}</span><b className="money">{rupiah(n.remaining)}</b>
          </li>)}
          {trigger.items.length>3&&<li>Dan {trigger.items.length-3} kebutuhan lainnya</li>}
        </ul>
        {trigger.items.some(n=>n.dueOn<today)&&<small>Termasuk tunggakan sejak {formatDay(trigger.items[0].dueOn,true)}.</small>}
        {p.endGap!==null&&p.endGap>gap.amount&&<small>
          Sampai {formatDay(p.through)}, total kekurangan menjadi <strong className="money negative">{rupiah(p.endGap)}</strong>.
        </small>}
      </>:p.needs.length?<>
        <div className="cash-date positive"><CheckCircle2/>Total cukup sampai {formatDay(p.through,true)}</div>
        <h2 className="money big">Sisa {rupiah(p.after!)}</h2>
        <p>Setelah membayar {p.needs.length} kebutuhan senilai {rupiah(p.total)} dari kas saat ini.</p>
      </>:<>
        <h2><CalendarDays/>Belum ada tagihan sampai {formatDay(p.through)}.</h2>
        <p>Tambahkan tagihan yang masih berjalan untuk melihat pengaruhnya pada kas.</p>
        <button className="primary" onClick={()=>show('Tambah tagihan',<AgreementForm/>)}>Tambah tagihan</button>
      </>}
    </div>
    <AccountWarning projection={p}/>
    {promise&&<div className="demo-try">
      <small>{promise.rest<promise.amount?'Sisa janji '+promise.schedule.label:
        'Janji bayar '+promise.schedule.label+' belum masuk kas.'}</small>
      <button onClick={()=>show('Catat uang masuk',<PaymentReview target={promise.key}/>)}>
        Coba terima {rupiah(promise.rest)}<ArrowRight/>
      </button>
    </div>}
    <CashChart p={p}/>
    {p.rows.length>0&&<div className="hero-actions">
      <button className={known?'primary':'secondary'} onClick={()=>show('Hitungan kas',<DailyDetail projection={p}/>)}>Lihat hitungan<ArrowRight/></button>
      {known&&<button className="secondary" onClick={()=>show('Bandingkan urutan',<OrderEditor query={p.query}/>)}>Bandingkan urutan</button>}
    </div>}
    {known&&saved&&<small>{saved.basis===basisFor(p)?'Pilihan urutan tersimpan. Mengatur urutan tidak mengubah saldo.':'Daftar berubah. Tinjau kembali urutan bayar.'}</small>}
  </section>
}
