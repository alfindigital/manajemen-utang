import {ArrowRight,CalendarDays,Landmark,ReceiptText,Wallet,Plus} from 'lucide-react'
import {pendingStep} from '../../application/profiles'
import {accountsOf} from '../../domain/accounts'
import {AccountActions} from '../accounts/Allocation'
import {AccountRows} from '../accounts/Accounts'
import {AgreementForm} from '../records/AgreementForm'
import {BillList} from '../records/Records'
import {billIndex} from '../../domain/bills'
import {ScheduleForm} from '../schedule/ScheduleForm'
import {rupiah} from '../../domain/money'
import {formatDay} from '../../domain/day'
import {step} from '../../domain/model'
import {useScreen,useSubmit} from '../../ui/context'

const items={
  accounts:[Wallet,'Saldo rekening','Masukkan uang yang sudah tersedia. Sertakan uang tunai dan saldo dompet digital jika digunakan.','Tambah rekening'],
  income:[Landmark,'Uang masuk','Catat jadwal gaji atau pemasukan lainnya. Jumlah ini tetap menjadi pengingat sampai uang benar-benar diterima.','Tambah pemasukan'],
  expenses:[CalendarDays,'Kebutuhan rutin','Catat biaya seperti sewa dan listrik. Cicilan punya langkah tersendiri.','Tambah pengeluaran'],
  bills:[ReceiptText,'Tagihan','Catat utang dan piutang berdasarkan tagihan yang masih berjalan.','Tambah tagihan'],
} as const
export function Steps(){
  const {book,visit,show}=useScreen()
  const {submit,error,writing}=useSubmit()
  const current=pendingStep(book)
  if(!current)return null
  const [Icon,title,desc,action]=items[current]
  const index=step.options.indexOf(current)
  const rows=billIndex(book)
  const kind=current==='income'?'income':'expense'
  const schedules=book.schedules.filter(s=>s.kind===kind&&s.profileId===book.activeProfileId&&!s.stoppedFrom)
  const entered=current==='accounts'?accountsOf(book).length>0:current==='bills'?rows.length>0:schedules.length>0
  function open(){
    show(action,current==='bills'?<AgreementForm/>:<ScheduleForm initial={kind}/>)
  }
  return <section className="setup-card stack">
    <div>
      <div className="line"><strong>Siapkan buku</strong><small>Langkah {index+1} dari 4</small></div>
      <div className="meter" aria-hidden="true">{step.options.map((s,i)=><span className={i<=index?'filled':''} key={s}/>)}</div>
    </div>
    <div className="symbol"><Icon/></div>
    <div><h1>{title}</h1><p>{desc}</p></div>
    {current==='bills'&&entered&&<BillList rows={rows}/>}
    {(current==='expenses'||current==='income')&&schedules.map(s=><div className="line subtle" key={s.id}><span>{s.label}<small>{formatDay(s.startOn)}</small></span><strong>{rupiah(s.amount)}</strong></div>)}
    {current==='accounts'?<>{entered&&<AccountRows simple/>}<AccountActions/></>:
      <button className="primary" onClick={open}><Plus/>{action}</button>}
    <button className="secondary" disabled={writing} onClick={()=>submit(()=>({kind:'confirmStep',step:current,entered}),'Langkah tersimpan')}>{entered?'Lanjut':'Tidak ada'}<ArrowRight/></button>
    {error&&<div role="alert">{error}</div>}
    <button className="text-action" onClick={()=>visit('home')}>Lanjutkan nanti</button>
  </section>
}
