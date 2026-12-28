import {CalendarDays,House,LockKeyhole,NotebookTabs,Settings2,Wallet,ShieldCheck,RotateCcw,LogOut} from 'lucide-react'
import {useScreen,type PageName} from './context'
import {Brand} from './Brand'
import {Settings} from '../features/Settings'
import {lock} from '../application/session'

export function Navigation({page,hidden}:{page:PageName,hidden:boolean}){
  const {visit,demo}=useScreen()
  return <aside className="rail" aria-hidden={hidden}>
    <Brand/>
    <nav aria-label="Menu utama">
      {([['home','Ringkasan',House],['bills','Catatan',NotebookTabs],['dates','Jadwal',CalendarDays],['accounts','Rekening',Wallet]] as const)
        .map(([key,title,Icon])=><button type="button" key={key} aria-current={page===key?'page':undefined} onClick={()=>visit(key)}>
          <Icon/>{title}
        </button>)}
    </nav>
    <div className="rail-bottom">
      {demo?<div className="privacy"><RotateCcw/><span>Data demo<small>Muat ulang untuk mulai dari awal.</small></span></div>:
        <div className="privacy"><ShieldCheck/><span>Tersimpan lokal<small>Di peramban ini</small></span></div>}
    </div>
  </aside>
}
export function Tools(){
  const {show,demo}=useScreen()
  if(demo)return <div className="toolbox demo-tools">
    <button aria-label="Ulangi demo" title="Ulangi demo" onClick={demo.reset}><RotateCcw/><span>Ulangi</span></button>
    <button aria-label="Keluar demo" onClick={()=>window.location.replace('/')}><LogOut/>Keluar</button>
  </div>
  return <div className="toolbox">
    <button aria-label="Pengaturan" title="Pengaturan" onClick={()=>show('Pengaturan',<Settings/>)}><Settings2/><span>Pengaturan</span></button>
    <button aria-label="Kunci sekarang" title="Kunci sekarang" onClick={()=>lock()}><LockKeyhole/><span>Kunci sekarang</span></button>
  </div>
}
