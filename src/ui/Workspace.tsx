import {useState,useEffect,type ReactNode} from 'react'
import {Check} from 'lucide-react'
import {Summary} from '../features/summary/Summary'
import {Navigation,Tools} from './Navigation'
import {type Book,active} from '../domain/model'
import {dayIn} from '../domain/day'
import {pendingStep} from '../application/profiles'
import {lock,save,type RestoreResult} from '../application/session'
import {Restored} from '../features/settings/RestoreReview'
import type {Verified} from '../storage/crypto'
import {MAX_BYTES} from '../storage/envelope'
import {MakeBackup} from '../features/settings/Backup'
import {Steps} from '../features/start/Steps'
import {ScreenContext,type PageName,type Layer,type Save,useScreen} from './context'
import {ProfilePicker} from './ProfilePicker'
import {Dialog} from './Dialog'
import {Brand} from './Brand'
import './workspace.css'
import './forms.css'
import {Accounts} from '../features/accounts/Accounts'
import {Records} from '../features/records/Records'
import {Schedule} from '../features/schedule/Schedule'
import './layout.css'

type Props={book:Book,size:number,writing:boolean,stale:boolean,verified?:Verified,outcome?:RestoreResult,
  demo?:{save:Save,reset:()=>void}}
export function Workspace({book,size,writing,stale,verified,outcome,demo}:Props){
  const [page,setPage]=useState<PageName>(()=>pendingStep(book)?'steps':'home')
  const [today,setDay]=useState(()=>dayIn(book.timeZone))
  const [layer,setLayer]=useState<Layer|undefined>(()=>outcome?{
    title:outcome==='restored'?'Buku dipulihkan':'Pemulihan dibatalkan',content:<Restored outcome={outcome}/>,
  }:undefined)
  const [message,setMessage]=useState('')
  const profile=active(book)
  useEffect(()=>{
    if(!writing)return
    const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue=true}
    window.addEventListener('beforeunload',warn)
    return ()=>window.removeEventListener('beforeunload',warn)
  },[writing])
  useEffect(()=>{
    function tick(){setDay(dayIn(book.timeZone))}
    const interval=window.setInterval(tick,20000)
    document.addEventListener('visibilitychange',tick)
    return ()=>{window.clearInterval(interval);document.removeEventListener('visibilitychange',tick)}
  },[book.timeZone])
  useEffect(()=>{
    if(!message)return
    const id=window.setTimeout(()=>setMessage(''),3000)
    return ()=>clearTimeout(id)
  },[message,book.updatedAt])
  function show(title:string,content:ReactNode,compact=false){
    setMessage('')
    setLayer({title,content,compact})
  }
  function close(note=''){setLayer(undefined);setMessage(note)}
  function visit(next:PageName){close();setPage(next);window.scrollTo(0,0)}
  const step=pendingStep(book)
  const setup=page==='steps'&&step
  return <ScreenContext.Provider value={{book,size,writing,profile,today,visit,show,close,notify:setMessage,verified,
    demo,save:demo?demo.save:save}}>
    <div className={setup?'onboarding':'shell'}>
    {!setup&&<Navigation page={page==='steps'?'home':page} hidden={!!layer}/>}
    <header className={demo?'top demo-header':'top'} aria-hidden={!!layer}>
      <div className="top-inner">
        {setup&&<Brand/>}<ProfilePicker/>
        <Tools/>
      </div>
      {demo&&<small className="demo-note">Demo · Perubahan tidak disimpan</small>}
    </header>
    <main className="body" aria-hidden={!!layer}>
      {stale&&<div className="notice">Ada perubahan di tab lain. <button onClick={()=>lock(false)}>Buka ulang</button></div>}
      {size>=MAX_BYTES*.8&&<div className="notice">Ukuran buku mendekati batas 32 MiB. <button onClick={()=>show('Buat cadangan',<MakeBackup/>)}>Buat cadangan</button></div>}
      {setup?<Steps key={step}/>:page==='accounts'?<Accounts/>:page==='bills'?<Records/>:page==='dates'?<Schedule/>:<Summary/>}
    </main>
    </div>
    <div role="status" className="toast">{message&&<><Check/>{message}</>}</div>
    {layer&&<LayerView key={layer.title} {...layer}/>}
  </ScreenContext.Provider>
}

function LayerView({title,content,compact}:Layer){
  const {close,writing}=useScreen()
  const [dirty,mark]=useState(false)
  const [confirm,setConfirm]=useState(false)
  function dismiss(){if(!writing){if(dirty)setConfirm(true);else close()}}
  return <Dialog title={title} compact={compact} onDismiss={dismiss} dirty={()=>mark(true)} action={<ProfilePicker dirty={dirty}/>}>
    {content}
    {confirm&&<Dialog title="Buang perubahan?" onDismiss={()=>setConfirm(false)} compact>
      <div className="stack">
        <p>Isian yang belum tersimpan akan hilang kalau kamu menutup formulir ini.</p>
        <button className="primary" onClick={()=>setConfirm(false)}>Lanjutkan mengisi</button>
        <button className="danger" onClick={()=>close()}>Buang perubahan</button>
      </div>
    </Dialog>}
  </Dialog>
}
