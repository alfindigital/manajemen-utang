import {LockKeyhole,ShieldCheck} from 'lucide-react'
import {useScreen} from '../ui/context'
import {zones} from '../domain/day'
import {lock} from '../application/session'
import {BackupControls} from './settings/Backup'
import {RestoreFile} from './settings/RestoreReview'
import {OfflineInfo} from './settings/OfflineInfo'

export function Settings(){
  const {book,show,writing}=useScreen()
  return <div className="stack">
    <BackupControls onRestore={()=>show('Pulihkan cadangan',<RestoreFile/>)}/>
    <OfflineInfo writing={writing}/>
    <section className="stack">
      <h3>Keamanan buku</h3>
      <div className="info"><ShieldCheck/><span>Catatan terenkripsi di peramban ini. Setelah 5 menit tanpa aktivitas, buku terkunci otomatis.</span></div>
      <button className="secondary" onClick={()=>lock()}><LockKeyhole/>Kunci sekarang</button>
      <div className="line">Zona waktu buku <strong>{['WIB','WITA','WIT'][zones.indexOf(book.timeZone)]}</strong></div>
    </section>
    <section>
      <h3>Bantuan</h3>
      <details><summary>Bagaimana kas dihitung?</summary>
        <p>Kas hanya memakai saldo bagian profil ini. Pengeluaran rutin dan sisa tagihan mengurangi proyeksi sejak jatuh tempo.</p>
        <p>Gaji dan janji belum masuk kas. Catat penerimaan saat uang benar-benar diterima.</p>
      </details>
      <details><summary>Bagaimana jika satu rekening dipakai bersama?</summary>
        <p>Buka Rekening lalu pilih Atur pembagian. Bagilah saldo penuh antara kedua profil. Sisa yang belum dibagi tidak masuk hitungan.</p>
        <p>Jika saldo bank berbeda, pilih Periksa saldo. Jelaskan selisih sebelum memakai saran terkait rekening itu.</p>
      </details>
      <details><summary>Catatan tidak terlihat?</summary>
        <p>Pastikan kamu memakai perangkat, peramban, alamat, profil, dan ikon aplikasi yang sama. Jangan hapus data peramban.</p>
        <p>Mode privat dapat menghapus catatan saat jendela ditutup. Gunakan peramban utama di perangkat pribadi.</p>
      </details>
      <details><summary>Privasi dan batas penggunaan</summary>
        <p>Aplikasi ini membantu pencatatan dan simulasi. Ketepatan hitungan bergantung pada data yang kamu masukkan.</p>
        <p>Aplikasi tidak terhubung ke bank, tidak memindahkan dana, dan tidak mengirim pesan. Tidak ada akun atau sinkronisasi otomatis.</p>
        <p>Jaga layar dan perangkat saat buku terbuka. Siapa pun yang tahu sandi lokal bisa melihat kedua profil.</p>
      </details>
    </section>
  </div>
}
