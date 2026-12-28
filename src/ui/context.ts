import {createContext,useContext,useRef,useState,type ReactNode} from 'react'
import type {Book,Profile} from '../domain/model'
import {uid} from '../domain/model'
import {messageOf} from '../domain/errors'
import type {Command} from '../application/commands'
import {canonical} from '../application/commit'
import type {Verified} from '../storage/crypto'
export type PageName='home'|'bills'|'dates'|'accounts'|'steps'
export type Layer={title:string,content:ReactNode,compact?:boolean}
export type Save=(command:Command,operationId?:string)=>Promise<unknown>
type Screen={
  save:Save,demo?:{reset:()=>void},
  book:Book,profile:Profile,today:string,writing:boolean,size:number,verified?:Verified,
  visit:(page:PageName)=>void,show:(title:string,content:ReactNode,compact?:boolean)=>void,
  close:(message?:string)=>void,notify:(text:string)=>void,
}
export const ScreenContext=createContext<Screen|null>(null)
export function useScreen(){
  const ctx=useContext(ScreenContext)
  if(!ctx)throw new Error('Missing screen')
  return ctx
}
export function useSubmit(){
  const {close,writing,save}=useScreen()
  const [error,setError]=useState('')
  const intent=useRef({id:uid() as string,key:'',busy:false})
  async function submit(build:()=>Command,message='Tersimpan'){
    const token=intent.current
    if(writing||token.busy)return
    token.busy=true
    setError('')
    try{
      const cmd=build()
      const key=canonical(cmd)
      if(token.key!==key){token.id=uid();token.key=key}
      await save(cmd,token.id)
      close(message)
    }catch(e){setError(messageOf(e))}
    finally{token.busy=false}
  }
  return {submit,error,writing,setError}
}
