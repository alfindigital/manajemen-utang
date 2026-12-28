import {ArrowDownLeft,ArrowUpRight,Landmark} from 'lucide-react'
import {CashForm} from './CashForm'
import {HistoryButton} from '../records/History'
import {Transfers} from './TransferForm'
import {accountsOf,available,shareOf,pendingFor} from '../../domain/accounts'
import {Observe,Reconcile} from './Reconcile'
import {profileName} from '../../domain/model'
import {rupiah} from '../../domain/money'
import {useScreen} from '../../ui/context'
import {AccountActions,Allocation} from './Allocation'

export function AccountRows({simple=false}:{simple?:boolean}){
  const {book,profile,show}=useScreen()
  return <div className="rows">
    {accountsOf(book).map(a=><div key={a.id} className="entry">
      <div className="row">
        <span className="mini"><Landmark/></span>
        <div className="grow"><strong>{a.label}</strong>
          <small>{a.shares.length>1?'Rekening bersama':'Bagian '+profileName[profile.id]}</small>
        </div>
        <strong className="money">{rupiah(shareOf(a,profile.id)!)}</strong>
      </div>
      {pendingFor(book,a.id)?<div className="notice">
        <button className="text-action" onClick={()=>show('Cocokkan saldo',<Reconcile id={a.id}/>)}>Saldo perlu dicocokkan</button>
      </div>:!simple&&<div className="actions">
        <button className="text-action" onClick={()=>show('Periksa saldo',<Observe id={a.id}/>)}>Periksa saldo</button>
        <button className="text-action" onClick={()=>show('Bagi saldo',<Allocation account={a}/>)}>Atur pembagian</button>
        <button className="text-action" onClick={()=>show('Tautkan bukti',<Reconcile id={a.id}/>)}>Tautkan bukti</button>
      </div>}
    </div>)}
  </div>
}
export function Accounts(){
  const {book,profile,show}=useScreen()
  return <div className="stack">
    <div className="line"><h1>Rekening</h1><HistoryButton/></div>
    <section className="panel stack">
      <div><p>Kas tercatat · {profileName[profile.id]}</p>
        <strong className="money big">{rupiah(available(book))}</strong>
      </div>
      {accountsOf(book).length?<AccountRows/>:<p>Belum ada rekening di profil ini.</p>}
      {!!accountsOf(book).length&&<div className="cash-actions">
        <button className="secondary" onClick={()=>show('Uang masuk',<CashForm kind="in"/>)}><ArrowDownLeft/>Uang masuk</button>
        <button className="secondary" onClick={()=>show('Uang keluar',<CashForm kind="out"/>)}><ArrowUpRight/>Uang keluar</button>
      </div>}
      <AccountActions/>
    </section>
    <Transfers/>
  </div>
}
