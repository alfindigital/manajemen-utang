import {useState} from 'react'
import {ArrowRight,Landmark,Plus} from 'lucide-react'
import {type Account,type ProfileId,profileName,type Share} from '../../domain/model'
import {allocate,shareOf} from '../../domain/accounts'
import {rupiah} from '../../domain/money'
import {useScreen,useSubmit} from '../../ui/context'
import {AmountField,TextField,TotalLine,asMoney,asName,Submit,maybeMoney} from '../../ui/Fields'

export type Split=Partial<Record<ProfileId,string>>
export function splitFrom(account:Account):Split {
  return Object.fromEntries(account.shares.map(s=>[s.profileId,String(s.amount)]))
}
export function partsOf(split:Split):Share[]{
  return Object.entries(split).map(([p,v])=>({profileId:p as ProfileId,amount:asMoney(v,true)}))
}
export function ShareFields({account,balance,split,setSplit,existingOnly=false}:{account?:Account,balance?:number,split:Split,setSplit:(s:Split)=>void,existingOnly?:boolean}){
  const {book,profile}=useScreen()
  const parts=Object.values(split).map(maybeMoney)
  const total=parts.reduce<number>((n,v)=>n+(v??0),0)
  const left=balance===undefined||parts.includes(undefined)?null:balance-total
  return <fieldset className="stack">
    <legend>Pembagian saldo</legend>
    {book.profiles.filter(p=>!existingOnly||split[p.id]!==undefined).map(({id})=>{
      const previous=account&&shareOf(account,id)
      const optional=!existingOnly&&id!==profile.id&&previous===undefined
      function change(value:string){
        const next={...split,[id]:value}
        if(optional&&value==='')delete next[id]
        setSplit(next)
      }
      return <div key={id}>
        <AmountField label={`Bagian ${profileName[id]}`} value={split[id]??''} onChange={change} optional={optional}
          hint={optional?'Kosongkan jika profil ini tidak memakai rekening. Isi 0 untuk menghubungkan tanpa membagi uang.':undefined}/>
        {account&&<small>Sebelumnya {previous===undefined?'belum dipakai':rupiah(previous)}</small>}
      </div>
    })}
    {left!==null&&(Number.isSafeInteger(total)?left<0?<div role="alert">Pembagian melebihi saldo sebesar {rupiah(-left)}.</div>:
      <div className="subtle"><TotalLine label="Belum dibagi" value={left}/></div>:<div role="alert">Jumlah bagian terlalu besar.</div>)}
    <small>Uang yang belum dibagi tidak masuk kas profil mana pun. Pembagian tidak memindahkan uang di bank.</small>
  </fieldset>
}
export function Allocation({account}:{account?:Account}){
  const {book,profile}=useScreen()
  const {error,writing,submit}=useSubmit()
  const [name,setName]=useState(account?.label??'')
  const [text,setText]=useState(account?String(account.balance):'')
  const [manual,setManual]=useState(!!account)
  const [confirm,setConfirm]=useState(false)
  const [split,setSplit]=useState<Split>(()=>({[profile.id]:'0',...(account?splitFrom(account):{})}))
  const balance=maybeMoney(text)
  const duplicate=!account&&book.accounts.some(a=>a.label.toLowerCase()===name.trim().toLowerCase())
  function build(){
    const balance=asMoney(text,true)
    const parts=manual?partsOf(split):[{profileId:profile.id,amount:balance}]
    const {shares}=allocate(balance,parts)
    if(account)return {kind:'allocate' as const,id:account.id,shares}
    return {kind:'saveAccount' as const,account:{label:asName(name),balance,shares,confirmDuplicate:duplicate&&confirm}}
  }
  const total=Object.values(split).reduce((n,v)=>n+(maybeMoney(v)??0),0)
  return <form className="stack" onSubmit={e=>{e.preventDefault();void submit(build,account?'Pembagian tersimpan':'Rekening tersimpan')}}>
    {account?<div className="subtle"><TotalLine label={account.label} value={account.balance}/><small>Saldo seluruh rekening</small></div>:<>
      <TextField label="Nama rekening" value={name} onChange={v=>{setName(v);setConfirm(false)}}/>
      <small>Contohnya Tunai atau Bank harian. Jangan masukkan nomor rekening.</small>
      {duplicate&&<label className="check notice"><input type="checkbox" checked={confirm} onChange={e=>setConfirm(e.target.checked)}/>Nama sudah dipakai. Saya memastikan ini rekening lain.</label>}
      <AmountField label="Saldo saat ini" value={text} onChange={setText}/>
      <label className="check"><input type="checkbox" checked={manual} onChange={e=>{
        setManual(e.target.checked)
        if(e.target.checked)setSplit({...split,[profile.id]:text})
      }}/>Bagi saldo secara manual</label>
    </>}
    {manual?<ShareFields account={account} balance={balance} split={split} setSplit={setSplit}/>:
      <div className="info">Seluruh saldo masuk ke profil {profileName[profile.id]}. Kamu bisa mengubah pembagiannya nanti.</div>}
    <Submit error={error} writing={writing} disabled={(manual&&balance!==undefined&&total>balance)||(duplicate&&!confirm)}>
      {account||manual?'Simpan pembagian':'Simpan rekening'}
    </Submit>
  </form>
}
export function AccountActions(){
  const {book,show}=useScreen()
  return <div className="choices">
    <button className="primary" onClick={()=>show('Tambah rekening',<Allocation/>)}><Plus/>Tambah rekening</button>
    {book.accounts.length>0&&<button className="secondary" onClick={()=>show('Pilih rekening',<Reuse/>,true)}>
      <Landmark/>Pakai rekening yang sudah ada
    </button>}
  </div>
}
function Reuse(){
  const {book,show}=useScreen()
  return <div className="stack">
    <p>Pilih rekening yang sama untuk mengatur pembagian. Saldo bank hanya dicatat sekali.</p>
    {book.accounts.map(a=><button className="choice" key={a.id} onClick={()=>show('Bagi saldo',<Allocation account={a}/>)}>
      <Landmark/><span>{a.label}<small>Saldo penuh {rupiah(a.balance)}</small></span><ArrowRight/>
    </button>)}
  </div>
}
