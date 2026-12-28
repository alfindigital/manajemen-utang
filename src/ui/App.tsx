import { useEffect,useSyncExternalStore } from 'react'
import {subscribe,snapshot,watchSession,detect} from '../application/session'
import {Workspace} from './Workspace'
import { Frame,Start } from '../features/start/Start'
import { Unlock } from '../features/start/Unlock'
import { DemoButton } from '../features/start/DemoButton'
export function App(){
  const state=useSyncExternalStore(subscribe,snapshot)
  useEffect(watchSession,[])
  if(state.status==='empty')return <Start reverted={state.reverted}/>
  if(state.status==='locked')return <Frame><Unlock/></Frame>
  if(state.status==='error')return <Frame><h1>Buku belum tersedia</h1><div role="alert">{state.message}</div><button className="secondary" onClick={detect}>Periksa lagi</button><DemoButton/></Frame>
  if(state.status!=='open')return <main className="center" role="status">Memeriksa catatan…</main>
  return <Workspace key={state.book.revision.epoch+state.book.activeProfileId} {...state}/>
}
