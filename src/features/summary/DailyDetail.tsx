import {ChevronRight,CalendarDays,ArrowUpRight} from 'lucide-react'
import {formatDay} from '../../domain/day'
import {type Need,type Projection} from '../../domain/projection'
import {type EventRow,events} from '../../domain/schedules'
import {rupiah} from '../../domain/money'
import {useScreen} from '../../ui/context'
import {TotalLine} from '../../ui/Fields'
import {Detail} from '../records/Detail'
import {needName} from './names'
import {EventDetail} from '../schedule/Schedule'

export function NeedButton({need,items}:{need:Need,items?:Map<string,EventRow>}){
  const {book,today,show}=useScreen()
  const overdue=need.dueOn<today
  const schedule=need.key.includes('@')
  const account=need.sourceId?book.accounts.find(a=>a.id===need.sourceId):undefined
  function open(){
    if(schedule){
      const row=items?.get(need.key)??events(book,need.dueOn).find(r=>r.key===need.key)
      if(row)show('Detail jadwal',<EventDetail row={row}/>)
    }else show('Detail tagihan',<Detail id={need.key}/>)
  }
  return <button className="row tap" onClick={open}>
    <span className="mini">{schedule?<CalendarDays/>:<ArrowUpRight/>}</span>
    <span className="grow"><strong>{needName(need)}</strong>
      <small className={overdue?'negative':''}>{overdue?'Terlambat · ':''}{formatDay(need.dueOn)}
        {account?' · '+account.label:''}{need.impact==='high'?' · Dampak tinggi':''}</small>
    </span>
    <span className="money">{rupiah(need.remaining)}</span><ChevronRight/>
  </button>
}
export function DailyDetail({projection:p}:{projection:Projection}){
  const {today}=useScreen()
  return <div className="stack">
    <p>Termasuk tunggakan dan pengeluaran sampai {formatDay(p.through,true)}. Pemasukan terjadwal belum menambah kas.</p>
    {p.available!==null&&<TotalLine label="Kas tersedia" value={p.available}/>}
    {p.rows.map(day=><section key={day.day} className="daily">
      <h3>{day.day===today?'Hari ini · ':''}{formatDay(day.day,true)}</h3>
      {day.before!==null&&<TotalLine label="Sebelum tagihan" value={day.before}/>}
      <div className="rows">
        {day.items.map(n=><div className="entry" key={n.key}><NeedButton need={n}/></div>)}
      </div>
      <div className="subtle">
        <TotalLine label="Pengeluaran hari itu" value={day.need}/>
        <TotalLine label="Kebutuhan kumulatif" value={day.cumulative}/>
        {day.after!==null&&<div className={day.after<0?'negative':'positive'}>
          <TotalLine label={day.after<0?'Kurang':'Sisa'} value={Math.abs(day.after)}/>
        </div>}
      </div>
    </section>)}
    {p.after!==null&&<TotalLine label={`${p.after<0?'Kekurangan':'Sisa'} sampai ${formatDay(p.through)}`} value={Math.abs(p.after)}/>}
  </div>
}
