import {useState,type FormEvent} from 'react'
import {ArrowRight,LockKeyhole} from 'lucide-react'
import { unlock } from '../../application/session'
import { messageOf,ensure } from '../../domain/errors'
import { checkPassword } from '../../storage/crypto'
import {DemoButton} from './DemoButton'

export function PasswordFields({label='Sandi lokal',confirm=false}:{label?:string,confirm?:boolean}){
  const [visible,toggle]=useState(false)
  const type=visible?'text':'password'
  return <div className="passwords">
    <label>{label}
      <input name="pass" type={type} required autoCapitalize="none" spellCheck={false}
        autoComplete={confirm?'new-password':'current-password'}/>
    </label>
    {confirm&&<label>Ulangi {label.toLowerCase()}
      <input name="repeat" type={type} required autoCapitalize="none" spellCheck={false} autoComplete="new-password"/>
    </label>}
    <button type="button" className="text-action" aria-pressed={visible} onClick={()=>toggle(!visible)}>
      {visible?'Sembunyikan':'Tampilkan'} sandi
    </button>
  </div>
}
export function secret(form:HTMLFormElement,confirm:boolean){
  const formData=new FormData(form)
  const value=checkPassword(String(formData.get('pass')??''))
  if(confirm)ensure(value===String(formData.get('repeat')).normalize('NFC'),'INVALID_PASSWORD','Kedua sandi belum sama. Coba periksa lagi.')
  return value
}
export function Unlock(){
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault()
    if(busy)return
    setBusy(true);setError('')
    try{await unlock(secret(event.currentTarget,false))}
    catch(e){setError(messageOf(e))}
    finally{setBusy(false)}
  }
  return <form onSubmit={submit} className="stack">
    <div className="symbol"><LockKeyhole/></div>
    <div><h1>Buka buku</h1><p>Masukkan sandi lokal yang kamu buat di perangkat ini.</p></div>
    <PasswordFields/>
    {error&&<div role="alert">{error}</div>}
    <button className="primary" disabled={busy}>{busy?'Memeriksa…':'Buka buku'}<ArrowRight/></button>
    <DemoButton disabled={busy}/>
    <details><summary>Lupa sandi?</summary>
      <p>Sandi lokal tidak bisa diatur ulang. Jika ada cadangan, buka di peramban lain dengan sandi cadangan.</p>
      <p>Jangan hapus data peramban ini. Kalau bukunya masih terbuka di tab lain, buat cadangan di sana.</p>
    </details>
  </form>
}
