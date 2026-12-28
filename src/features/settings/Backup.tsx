import {type FormEvent,useState,useEffect,useRef} from 'react'
import {Download,FileCheck2,HardDriveDownload,ShieldCheck,ArchiveRestore} from 'lucide-react'
import {useScreen} from '../../ui/context'
import {type BackupView,inspectBackup,exportBackup} from '../../application/backup'
import {currentVersion,rememberVerification,requireCurrent} from '../../application/session'
import {type Book,sameVersion,profileName} from '../../domain/model'
import {ensure,DomainError,messageOf} from '../../domain/errors'
import {PasswordFields,secret} from '../start/Unlock'
import {Problem} from '../../ui/Fields'
import {BookReview,when} from './BookReview'
import './files.css'

function Status(){
  const {book,verified}=useScreen()
  if(!verified)return <p>Belum ada cadangan yang diperiksa di perangkat ini.</p>
  return <div><p>Cadangan diperiksa {when(verified.checkedAt,book.timeZone)}.</p>
    {!sameVersion(book.revision,verified.revision)&&<small>Ada perubahan sejak pemeriksaan itu.</small>}
  </div>
}
export function BackupReminder(){
  const {book,show,verified}=useScreen()
  if(verified&&sameVersion(book.revision,verified.revision))return null
  return <div className="backup-reminder">
    <ShieldCheck/><div><Status/>
      <button className="text-action" onClick={()=>show('Buat cadangan',<MakeBackup/>)}>Buat cadangan</button>
    </div>
  </div>
}
export function BackupControls({onRestore}:{onRestore:()=>void}){
  const {show}=useScreen()
  return <section className="stack">
    <h3>Cadangan dan pindah perangkat</h3>
    <Status/>
    <button className="primary" onClick={()=>show('Buat cadangan',<MakeBackup/>)}><HardDriveDownload/>Buat cadangan</button>
    <button className="secondary" onClick={()=>show('Periksa cadangan',<CheckBackup/>)}><FileCheck2/>Periksa cadangan</button>
    <button className="secondary" onClick={onRestore}><ArchiveRestore/>Pulihkan cadangan</button>
    <small>Data peramban bisa terhapus. Simpan cadangan secara terpisah dan periksa isinya setelah mengunduh.</small>
  </section>
}
export function MakeBackup(){
  const {book,show}=useScreen()
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const mounted=useRef(true)
  useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false}},[])
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault()
    if(busy)return
    setBusy(true);setError('')
    try{
      const file=await exportBackup(book,secret(e.currentTarget,true))
      await requireCurrent(book)
      if(!mounted.current)return
      const url=URL.createObjectURL(new Blob([file.bytes],{type:'application/octet-stream'}))
      const link=document.createElement('a')
      link.href=url;link.download=file.name
      document.body.append(link)
      try{link.click()}finally{link.remove();window.setTimeout(()=>URL.revokeObjectURL(url),60000)}
      show('Berkas dibuat',<div className="stack">
        <div className="info"><FileCheck2/><span>{when(file.exportedAt,book.timeZone)} · {file.name}</span></div>
        <p>Cari berkas di unduhan. Buka kembali di sini untuk memastikan berkas tersimpan dan sandinya sesuai.</p>
        <button className="primary" onClick={()=>show('Periksa cadangan',<CheckBackup/>)}>Periksa cadangan</button>
        <button className="secondary" onClick={()=>show('Buat cadangan',<MakeBackup/>)}>Buat berkas lagi</button>
      </div>)
    }catch(err){setError(messageOf(err))}
    finally{setBusy(false)}
  }
  return <form className="stack" onSubmit={submit}>
    <div><h3>Seluruh buku dalam satu berkas</h3>
      <p>Termasuk profil {book.profiles.map(p=>profileName[p.id]).join(' dan ')}, pembagian rekening, serta seluruh riwayat.</p>
    </div>
    <p>Buat sandi cadangan sepanjang 15–128 karakter. Simpan sandi terpisah dari berkas. Sandi ini tidak bisa diatur ulang.</p>
    <PasswordFields label="Sandi cadangan" confirm/>
    <Problem error={error}/>
    <button className="primary" disabled={busy}><Download/>{busy?'Menyiapkan…':'Unduh cadangan'}</button>
    <small>Untuk pindah ke HP atau laptop lain, buka aplikasi di sana dan pilih Pulihkan cadangan.</small>
  </form>
}
export function FileForm({target,onRead}:{target?:Book,onRead:(checked:BackupView)=>Promise<void>|void}){
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const mounted=useRef(true)
  useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false}},[])
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault()
    if(busy)return
    setBusy(true);setError('')
    const form=e.currentTarget
    try{
      const data=new FormData(form)
      const file=data.get('file')
      ensure(file instanceof File&&file.size>0,'INVALID_BACKUP')
      const result=await inspectBackup(file,String(data.get('pass')??''))
      if(!result.ok)throw new DomainError(result.code)
      await requireCurrent(target)
      if(mounted.current)await onRead(result)
    }catch(err){
      setError(messageOf(err))
      form.querySelector<HTMLInputElement>('input[name=pass]')?.focus()
    }finally{setBusy(false)}
  }
  return <form className="stack" onSubmit={submit}>
    <p>Pilih berkas .buku yang sudah kamu simpan. Pemeriksaan berlangsung di perangkat ini dan tidak mengganti catatan.</p>
    <label>Berkas cadangan<input name="file" type="file" required disabled={busy}/></label>
    <PasswordFields label="Sandi cadangan"/>
    <Problem error={error}/>
    <button className="primary" disabled={busy}><FileCheck2/>{busy?'Memeriksa…':'Periksa berkas'}</button>
  </form>
}
function CheckBackup(){
  const {book,close,show}=useScreen()
  async function onRead(result:BackupView){
    const status=await rememberVerification(book,result.book)
    if(!currentVersion(book))return
    show('Cadangan diperiksa',<div className="stack">
      <p>{status==='different'?'Berkas bisa dibuka, tetapi isinya berbeda dari buku saat ini.':'Isi cadangan sesuai dengan catatan saat ini.'} Catatan di perangkat tetap utuh.</p>
      {status==='unrecorded'&&<div role="alert">Penanda pemeriksaan belum tersimpan. Simpan berkas ini. Periksa lagi setelah ruang penyimpanan tersedia.</div>}
      <BookReview book={result.book} exportedAt={result.summary.exportedAt}/>
      <button className="primary" onClick={()=>close()}>Selesai</button>
    </div>)
  }
  return <FileForm target={book} onRead={onRead}/>
}
