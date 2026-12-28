import {Play} from 'lucide-react'

export const demoSupported=typeof globalThis.crypto?.randomUUID==='function'&&typeof structuredClone==='function'&&
  typeof globalThis.HTMLDialogElement?.prototype.showModal==='function'
export const browserHint='Untuk mencoba demo, buka tautan HTTPS di Chrome atau Safari versi terbaru.'

export function DemoButton({disabled=false}:{disabled?:boolean}){
  if(!demoSupported)return <small>{browserHint}</small>
  return <button type="button" className="secondary" disabled={disabled} onClick={()=>window.location.assign('/?demo')}>
    <Play/>Coba data demo
  </button>
}
