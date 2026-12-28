import {type FormEvent,useState} from 'react'
import {ArchiveRestore,ArrowLeft,ShieldCheck} from 'lucide-react'
import {type BackupView} from '../../application/backup'
import {guardPreview,restore,type RestoreResult} from '../../application/session'
import {type Book} from '../../domain/model'
import {messageOf} from '../../domain/errors'
import {useScreen} from '../../ui/context'
import {Problem} from '../../ui/Fields'
import {PasswordFields,secret} from '../start/Unlock'
import {MakeBackup,FileForm} from './Backup'
import {BookReview} from './BookReview'

export function RestoreFile(){
  const {book,show}=useScreen()
  return <FileForm target={book} onRead={file=>{
    guardPreview()
    show('Tinjau pemulihan',<Existing file={file} target={book}/>)
  }}/>
}
function Existing({file,target}:{file:BackupView,target:Book}){
  const {show,close}=useScreen()
  return <Confirm file={file} target={target} cancel={()=>close()}
    backup={()=>show('Buat cadangan',<MakeBackup/>)}/>
}
export function ImportStart({cancel}:{cancel:()=>void}){
  const [file,setFile]=useState<BackupView>()
  return file?<div className="stack">
    <h1>Tinjau pemulihan</h1>
    <Confirm file={file} cancel={cancel}/>
  </div>:<div className="stack">
    <button className="text-action back" onClick={cancel}><ArrowLeft/>Kembali</button>
    <h1>Pulihkan cadangan</h1>
    <div className="subtle">
      <p>Kalau buku kosong saat dibuka dari ikon, buat dan periksa cadangan di peramban asal. Lalu buka berkasnya di sini.</p>
      <small>Jangan hapus data peramban asal sebelum memastikan semua catatan sudah pulih.</small>
    </div>
    <FileForm onRead={data=>{guardPreview();setFile(data);window.scrollTo(0,0)}}/>
  </div>
}
type Props={file:BackupView,target?:Book,cancel:()=>void,backup?:()=>void}
function Confirm({file,target,cancel,backup}:Props){
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault()
    if(busy)return
    setBusy(true);setError('')
    try{
      await restore(file,target?.revision??null,true,target?undefined:secret(e.currentTarget,true))
    }catch(err){setError(messageOf(err))}
    finally{setBusy(false)}
  }
  return <form className="stack" onSubmit={submit}>
    {target&&<div className="notice stack">
      <strong>Semua profil di perangkat ini akan diganti.</strong>
      {target.bookId!==file.book.bookId&&<p>Cadangan ini berasal dari buku yang berbeda.</p>}
      <p>Perubahan yang hanya ada di perangkat ini akan hilang. Kedua buku tidak digabungkan.</p>
      <p>Periksa isinya sebelum memilih. Waktu perangkat bisa berbeda.</p>
      <button type="button" className="secondary" disabled={busy} onClick={backup}>Cadangkan buku ini dahulu</button>
    </div>}
    <div className={target?'comparison':''}>
      <section className="stack"><h3>Dari cadangan</h3>
        <BookReview book={file.book} exportedAt={file.summary.exportedAt}/>
      </section>
      {target&&<section className="stack"><h3>Di perangkat ini</h3><BookReview book={target}/></section>}
    </div>
    {target?<p>Sandi lokal perangkat ini tetap berlaku.</p>:<>
      <p>Buat sandi lokal baru sepanjang 15–128 karakter. Sandi ini akan membuka semua profil di perangkat ini.</p>
      <PasswordFields label="Sandi lokal baru" confirm/>
    </>}
    <Problem error={error}/>
    <button type="button" className="secondary" disabled={busy} onClick={cancel}>Batalkan pemulihan</button>
    <button type="submit" className={target?'danger':'primary'} disabled={busy}><ArchiveRestore/>
      {busy?'Memeriksa hasil…':target?'Ganti seluruh catatan di perangkat ini':'Pulihkan buku'}
    </button>
  </form>
}
export function Restored({outcome}:{outcome:RestoreResult}){
  const {book,close}=useScreen()
  return <div className="stack">
    {outcome==='restored'?<div className="info"><ShieldCheck/><span>Catatan sudah tersimpan dan berhasil dibuka ulang. Periksa saldo dan riwayat setiap profil.</span></div>
      :<div role="alert">Buku hasil pemulihan gagal diperiksa. Catatan sebelumnya sudah dikembalikan.</div>}
    <BookReview book={book}/>
    <button className="primary" onClick={()=>close()}>Buka catatan</button>
  </div>
}
