import {useState,useSyncExternalStore,useEffect} from 'react'
import {CloudOff,RefreshCw,Smartphone} from 'lucide-react'
import {checkOffline,offlineStatus,watchOffline,retryOffline,applyUpdate} from '../../offline/register'

export function OfflineInfo({compact=false,writing=false}:{compact?:boolean,writing?:boolean}){
  const {offlineReady,waiting,preparing,version}=useSyncExternalStore(watchOffline,offlineStatus)
  const [busy,setBusy]=useState(false)
  const [message,setMessage]=useState('')
  useEffect(()=>{void checkOffline()},[])
  async function activate(){
    setBusy(true)
    if(!await applyUpdate()){
      setMessage('Simpan isian lalu tutup tab aplikasi lainnya. Coba lagi setelahnya.')
      setBusy(false)
    }
  }
  const title=offlineReady?'Siap dipakai luring':preparing?'Menyiapkan akses luring…':'Belum siap luring'
  return <div className={compact?'offline compact-help':'offline stack'}>
    <div className="offline-state">{offlineReady?<Smartphone/>:<CloudOff/>}<span>{title}</span></div>
    {waiting&&<div className="stack notice">
      <p>Versi baru tersedia. Setelah memuat ulang, buka buku dengan sandi lokal.</p>
      <button className="secondary" onClick={activate} disabled={busy||writing}>Perbarui dan muat ulang</button>
      {message&&<small>{message}</small>}
    </div>}
    <details>
      <summary>Pasang di HP atau laptop</summary>
      <p>Buka alamat aplikasi melalui peramban utama. Tunggu sampai muncul “Siap dipakai luring”.</p>
      <p><strong>Android atau laptop</strong> · Buka menu Chrome dan pilih Instal aplikasi jika tersedia.</p>
      <p><strong>iPhone</strong> · Di Safari, ketuk Bagikan lalu Tambahkan ke Layar Utama.</p>
      <p>Kalau buku terlihat kosong dari ikon, kembali ke peramban asal. Buat dan periksa cadangan di sana, lalu pulihkan dari ikon.</p>
      <p>Alamat yang sama tidak memindahkan buku antarperangkat. Jaga berkas cadangan secara terpisah.</p>
      {version&&<small>Versi berkas {version}</small>}
      {!offlineReady&&!preparing&&<button className="text-action" onClick={()=>void retryOffline()}><RefreshCw/>Siapkan lagi saat daring</button>}
    </details>
  </div>
}
