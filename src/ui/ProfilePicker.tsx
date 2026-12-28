import {useState} from 'react'
import {Check,ChevronsUpDown,Store,Wallet} from 'lucide-react'
import {profileName} from '../domain/model'
import {messageOf} from '../domain/errors'
import {useScreen} from './context'
import {Dialog} from './Dialog'

export function ProfilePicker({dirty=false}:{dirty?:boolean}){
  const {book,profile,writing,save}=useScreen()
  const [display,set]=useState<'closed'|'pick'|'confirm'>('closed')
  const [error,setError]=useState('')
  const personal=profile.id==='personal'
  const Here=personal?Wallet:Store,There=personal?Store:Wallet
  const other=personal?'business':'personal'
  const exists=book.profiles.some(p=>p.id===other)
  function dismiss(){set('closed');setError('')}
  async function change(){
    if(dirty&&display!=='confirm'){set('confirm');return}
    try{await save({kind:exists?'switchProfile':'saveProfile',id:other});dismiss()}
    catch(e){setError(messageOf(e))}
  }
  return <>
    <button className="profile" aria-haspopup="dialog" onClick={()=>set('pick')} disabled={writing}>
      <Here/>{profileName[profile.id]}<ChevronsUpDown/>
    </button>
    {display!=='closed'&&<Dialog compact title={display==='pick'?'Pilih profil':'Buang perubahan?'} onDismiss={dismiss}>
      {display==='pick'?<div className="stack">
        <p>Saldo, catatan, dan urutan bayar terpisah untuk setiap profil.</p>
        <div className="choices">
          <div className="choice selected"><Here/><span>{profileName[profile.id]} · Aktif</span><Check/></div>
          <button className="choice" disabled={writing} onClick={change}><There/><span>{exists?'':'Buat profil '}{profileName[other]}</span></button>
        </div>
      </div>:<div className="stack">
        <p>Isian {profileName[profile.id]} yang belum tersimpan akan hilang jika kamu berpindah ke {profileName[other]}.</p>
        <button className="primary" onClick={dismiss}>Lanjutkan mengisi</button>
        <button className="danger" onClick={change} disabled={writing}>Buang perubahan</button>
      </div>}
      {error&&<div role="alert">{error}</div>}
    </Dialog>}
  </>
}
