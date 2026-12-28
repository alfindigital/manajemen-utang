import {useMemo,useState} from 'react'
import {ArrowDownLeft,ArrowUpRight,CalendarDays,ChevronRight,Clock3,Plus} from 'lucide-react'
import {project} from '../../domain/projection'
import {formatDay} from '../../domain/day'
import {type Period} from '../../domain/model'
import {DomainError,messageOf} from '../../domain/errors'
import {rupiah} from '../../domain/money'
import {useScreen} from '../../ui/context'
import {Problem} from '../../ui/Fields'
import {ScheduleRows} from '../schedule/Schedule'
import {BillList} from '../records/Records'
import {AgreementForm} from '../records/AgreementForm'
import {CashSummary} from './CashSummary'
import {BackupReminder} from '../settings/Backup'
import {NeedButton} from './DailyDetail'

export function Summary(){
  const {book,profile,today,show,visit,writing,save,demo}=useScreen()
  const p=useMemo(()=>{
    try{return project(book,{profileId:profile.id,today,horizon:profile.horizon})}
    catch(error){
      // Repeated amounts can outgrow the safe integer range as time passes.
      if(error instanceof DomainError&&error.code==='INVALID_AMOUNT')return null
      throw error
    }
  },[book,profile,today])
  const [problem,setProblem]=useState('')
  const due=p?p.receivables.filter(r=>r.bill.dueOn<=p.through).sort((a,b)=>a.bill.dueOn.localeCompare(b.bill.dueOn)):[]
  async function period(days:Period){
    if(days===profile.horizon)return
    try{await save({kind:'horizon',days});setProblem('')}
    catch(e){setProblem(messageOf(e))}
  }
  return <div className="overview">
    <div className="line overview-heading">
      <div><h1>Ringkasan</h1><p>{formatDay(today,true)}</p></div>
      <div className="segments period" role="group" aria-label="Rentang hitungan">
        {([7,30,90] as const).map(d=><button key={d} aria-pressed={d===profile.horizon}
          onClick={()=>void period(d)} disabled={writing}>{d} hari</button>)}
      </div>
    </div>
    <Problem error={problem}/>
    {!p?<section className="panel stack">
      <Problem error="Jumlah kebutuhan terlalu besar untuk dihitung tepat sampai Rp1."/>
      <p>Periksa nominal tagihan dan pengeluaran berulang. Pilih rentang lebih pendek untuk melihat kebutuhan terdekat.</p>
      <button className="primary" onClick={()=>visit('dates')}>Periksa jadwal</button>
      <button className="secondary" onClick={()=>visit('bills')}>Periksa tagihan</button>
    </section>:<div className="overview-grid">
      <div className="column">
        <CashSummary projection={p}/>
        <section className="panel due">
          <div className="line">
            <h2>Perlu dibayar</h2>
            <button className="text-action" onClick={()=>visit('dates')}>Lihat jadwal<ChevronRight/></button>
          </div>
          {p.needs.length>0?<div className="rows">
            {p.needs.slice(0,5).map(n=><div className="entry" key={n.key}><NeedButton need={n}/></div>)}
          </div>:<p>Belum ada tagihan atau pengeluaran rutin dalam rentang ini.</p>}
          {p.needs.length>0&&<div className="line due-total">
            <span>Semua kebutuhan sampai {formatDay(p.through)}</span><strong className="money">{rupiah(p.total)}</strong>
          </div>}
        </section>
      </div>
      <div className="column">
        <section className="panel overall">
          <h2>Utang dan piutang</h2>
          <div className="metric"><span className="mini"><ArrowUpRight/></span><div><small>Sisa utang</small><b className="money">{rupiah(p.debt)}</b></div></div>
          <div className="metric"><span className="mini"><ArrowDownLeft/></span><div><small>Sisa piutang</small><b className="money">{rupiah(p.receivable)}</b></div></div>
          <button className="secondary" onClick={()=>show('Tambah catatan',<AgreementForm/>)}><Plus/>Tambah catatan</button>
        </section>
        <section className="panel reminders">
          <h2>Belum diterima</h2>
          <small>Pengingat ini belum menambah kas.</small>
          {p.reminders.length>0?<ScheduleRows rows={p.reminders.slice(0,3)}/>:
            <div className="empty-row"><Clock3/><p>Belum ada pemasukan terjadwal atau janji bayar sampai {formatDay(p.through)}.</p></div>}
          {p.reminders.length>3&&<button className="text-action" onClick={()=>visit('dates')}>Semua pengingat<ChevronRight/></button>}
        </section>
        {due.length>0&&<section className="panel stack">
          <h2>Perlu ditagih</h2><BillList rows={due.slice(0,3)}/>
          <button className="text-action" onClick={()=>visit('dates')}><CalendarDays/>Buka jadwal</button>
        </section>}
        {!demo&&<BackupReminder/>}
      </div>
    </div>}
  </div>
}
