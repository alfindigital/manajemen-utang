import {CircleAlert} from 'lucide-react'
import {formatDay} from '../../domain/day'
import {rupiah} from '../../domain/money'
import {type Projection} from '../../domain/projection'
import {type SourceGap} from '../../domain/sources'
import {source} from '../../domain/accounts'
import {TotalLine} from '../../ui/Fields'
import {useScreen} from '../../ui/context'
import {NeedButton} from './DailyDetail'
import {Observe} from '../accounts/Reconcile'

function SourceDetail({projection:p,gap:g}:{projection:Projection,gap:SourceGap}){
  const {book,show}=useScreen()
  const account=source(book,g.accountId)
  return <div className="stack">
    <div><h3>{account.label}</h3><p>Hanya tagihan yang wajib memakai rekening ini. Pengeluaran fleksibel belum dibebankan ke rekening tertentu.</p></div>
    <div className="subtle stack">
      <TotalLine label="Bagian tersedia" value={g.available}/>
      <TotalLine label={'Wajib sampai '+formatDay(g.day??p.through)} value={g.need}/>
      {!!g.amount&&<TotalLine label="Kekurangan rekening" value={g.amount}/>}
    </div>
    <div className="rows">{p.needs.filter(n=>n.sourceId===g.accountId).map(n=><div className="entry" key={n.key}><NeedButton need={n}/></div>)}</div>
    <button className="secondary" onClick={()=>show('Periksa saldo',<Observe id={account.id}/>)}>Cek saldo bank</button>
  </div>
}
export function AccountWarning({projection:p}:{projection:Projection}){
  const {book,show}=useScreen()
  const gaps=Object.values(p.bySource).filter(g=>g.status==='ready'&&g.day&&g.amount)
  if(!gaps.length)return null
  return <div className="choices">
    {gaps.map(g=>{
      const label=source(book,g.accountId).label
      return <div className="source-warning" key={g.accountId}>
        <CircleAlert/><div>
          <strong>{label} kurang {rupiah(g.amount!)}</strong>
          <p>Perlu {rupiah(g.need)} sampai {formatDay(g.day!,true)}. Bagian tersedia {rupiah(g.available)}.</p>
          <button className="text-action" onClick={()=>show('Rekening wajib',<SourceDetail projection={p} gap={g}/>)}>Periksa rekening {label}</button>
        </div>
      </div>
    })}
    <small>Selisih rekening diperiksa terpisah dari total kas. Tidak ada uang yang dipindahkan.</small>
  </div>
}
