import { useState,type FormEvent,type ReactNode } from 'react'
import { ArrowLeft,ArrowRight, FileLock2, LockKeyhole, ShieldCheck, Store, Wallet } from 'lucide-react'
import { createBook,guardPreview,detect } from '../../application/session'
import { ImportStart } from '../settings/RestoreReview'
import { OfflineInfo } from '../settings/OfflineInfo'
import { type ProfileId,profileName } from '../../domain/model'
import { zones,type Zone } from '../../domain/day'
import { messageOf } from '../../domain/errors'
import { Brand } from '../../ui/Brand'
import { PasswordFields,secret } from './Unlock'
import { Artwork } from './Artwork'
import { DemoButton } from './DemoButton'

export function Frame({children,showArt=false}:{children:ReactNode,showArt?:boolean}){
  return <main className={`gate ${showArt?'welcome':'setup'}`}>
    <div className="art-side"><Brand/><Artwork/></div>
    <div className="gate-body"><div className="gate-box">{children}</div></div>
  </main>
}
function localZone(){
  const current=Intl.DateTimeFormat().resolvedOptions().timeZone
  return zones.find(zone=>zone===current)??zones[0]
}
export function Start({reverted}:{reverted?:boolean}){
  const [step,setStep]=useState(0)
  const [profile,setProfile]=useState<ProfileId>('personal')
  const [zone,setZone]=useState<Zone>(localZone)
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault()
    if(busy)return
    setBusy(true);setError('')
    try{await createBook(profile,zone,secret(event.currentTarget,true))}
    catch(e){setError(messageOf(e))}
    finally{setBusy(false)}
  }
  if(!step)return <Frame showArt>
    {reverted&&<div role="alert">Pemulihan gagal diperiksa. Perangkat ini tetap kosong. Coba ulangi dengan cadangan yang benar.</div>}
    <div className="intro">
      <h1>Kas cukup <br/>sampai kapan?</h1>
      <p>Catat utang dan piutang. Lihat kapan uangmu mulai kurang dan tagihan mana yang perlu didahulukan.</p>
    </div>
    <div className="start-actions">
      <button className="primary" onClick={()=>setStep(1)}>Mulai baru <ArrowRight/></button>
      <DemoButton/>
      <button className="text-action" onClick={()=>{guardPreview();setStep(3)}}><FileLock2/>Pulihkan cadangan</button>
    </div>
    <p className="private-note"><ShieldCheck size={18}/>Tanpa akun. Catatan terenkripsi di perangkat ini.</p>
    <OfflineInfo compact/>
  </Frame>
  if(step===3)return <Frame><ImportStart cancel={()=>void detect()}/></Frame>
  return <Frame>
    <button className="text-action back" disabled={busy} onClick={()=>{setError('');setStep(step===2?1:0)}}><ArrowLeft/>Kembali</button>
    {step===1&&<div className="stack">
      <div><h1>Pilih profil awal</h1><p>Kamu bisa memakai keduanya. Saldo dan catatan tiap profil tetap terpisah.</p></div>
      <fieldset className="choices"><legend className="sr-only">Profil awal</legend>
        {(['personal','business'] as const).map(kind=>{
          const Icon=kind==='personal'?Wallet:Store
          return <label key={kind} className={profile===kind?'choice selected':'choice'}>
            <Icon/><span><strong>{profileName[kind]}</strong>
              <small>{kind==='personal'?'Uang pribadi dan rumah tangga':'Kas dan tagihan usaha'}</small>
            </span>
            <input type="radio" name="profile" checked={profile===kind} onChange={()=>setProfile(kind)}/>
          </label>
        })}
      </fieldset>
      <label>Zona waktu buku
        <select value={zone} onChange={e=>setZone(e.target.value as Zone)}>
          {zones.map((v,i)=><option key={v} value={v}>{['WIB · Jakarta','WITA · Makassar','WIT · Jayapura'][i]}</option>)}
        </select>
      </label>
      <button className="primary" onClick={()=>setStep(2)}>Lanjut<ArrowRight/></button>
    </div>}
    {step===2&&<form className="stack" onSubmit={submit}>
      <div><h1>Lindungi catatanmu</h1>
        <p>Gunakan 15–128 karakter. Coba gabungkan beberapa kata panjang yang mudah kamu ingat.</p>
      </div>
      <PasswordFields confirm/>
      <div className="info"><LockKeyhole/><span>Satu sandi membuka kedua profil. Tanpa salinan cadangan, buku yang terkunci tidak bisa dipulihkan jika sandi terlupa.</span></div>
      {error&&<div role="alert">{error}</div>}
      <button className="primary" disabled={busy}>{busy?'Membuat buku…':'Buat buku'}<ArrowRight/></button>
      <small>Gunakan peramban utama di perangkat pribadi. Hindari mode privat karena catatan bisa hilang saat jendela ditutup.</small>
    </form>}
  </Frame>
}
