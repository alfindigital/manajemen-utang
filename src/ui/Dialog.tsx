import {type ReactNode,useContext,useId,useLayoutEffect,useRef} from 'react'
import {X} from 'lucide-react'
import {ScreenContext} from './context'
// One browser entry covers a stack of sheets. Replacing a sheet must not pop its successor.
const stack:Array<()=>void>=[]
let marker=''
function goBack(){
  if(!stack.length||history.state?.dialog===marker)return
  history.pushState({dialog:marker},'')
  stack.at(-1)?.()
}
function register(close:()=>void){
  if(!stack.length){
    if(!marker||history.state?.dialog!==marker){
      marker=crypto.randomUUID()
      history.pushState({dialog:marker},'')
    }
    window.addEventListener('popstate',goBack)
  }
  stack.push(close)
  return ()=>{
    stack.splice(stack.indexOf(close),1)
    queueMicrotask(()=>{
      if(stack.length)return
      window.removeEventListener('popstate',goBack)
      if(marker&&history.state?.dialog===marker)history.back()
      marker=''
    })
  }
}
type Props={title:string,onDismiss:()=>void,children:ReactNode,compact?:boolean,action?:ReactNode,dirty?:()=>void}
export function Dialog({title,onDismiss,children,compact,action,dirty}:Props){
  const demo=useContext(ScreenContext)?.demo
  const ref=useRef<HTMLDialogElement>(null)
  const label=useId()
  const close=useRef(onDismiss)
  close.current=onDismiss
  useLayoutEffect(()=>{
    const dialog=ref.current!
    const previous=document.activeElement
    dialog.showModal()
    dialog.querySelector('h2')?.focus({preventScroll:true})
    const unregister=register(()=>close.current())
    return ()=>{
      unregister()
      dialog.close()
      if(previous instanceof HTMLElement && previous.isConnected)previous.focus({preventScroll:true})
    }
  },[])
  return <dialog ref={ref} className={compact?'sheet compact':'sheet'} aria-labelledby={label}
    onCancel={e=>{
      // Choosing the same file again also raises a cancel event on the input.
      if(e.target!==e.currentTarget)return
      e.preventDefault();onDismiss()
    }} onClick={e=>{
      if(e.target===ref.current){
        const box=ref.current.getBoundingClientRect()
        if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)onDismiss()
      }
    }}>
    <div className="sheet-top">
      {demo&&<small className="demo-note">Demo · Perubahan tidak disimpan</small>}
      <h2 id={label} tabIndex={-1}>{title}</h2>
      {action}
      <button type="button" aria-label="Tutup" onClick={onDismiss}><X/></button>
    </div>
    <div className="sheet-body" onChangeCapture={dirty} onClickCapture={e=>{if((e.target as Element).closest('[data-edit]'))dirty?.()}}>{children}</div>
  </dialog>
}
