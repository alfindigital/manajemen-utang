import {useId,useState,type ReactNode} from 'react'
import {CircleAlert} from 'lucide-react'
import {parseRupiah,rupiah,amount} from '../domain/money'
import {ensure} from '../domain/errors'
import {validDay} from '../domain/day'
export function asMoney(value:string,allowZero=false){
  return amount(parseRupiah(value),allowZero)
}
export function asDate(day:string){
  ensure(validDay(day),'INVALID_DATE')
  return day
}
export function asName(label:string){
  const clean=label.trim()
  ensure(clean.length>0&&clean.length<=100,'INVALID_NAME')
  return clean
}
export function maybeMoney(text:string){
  try{return parseRupiah(text)}catch{return undefined}
}
export type InputProps={label:string,value:string,onChange:(v:string)=>void,optional?:boolean,disabled?:boolean}
export function AmountField({label,value,onChange,optional,disabled,hint}:InputProps&{hint?:string}){
  const id=useId()
  const [seen,setSeen]=useState(false)
  const n=maybeMoney(value)
  const invalid=value!==''&&n===undefined
  return <div className="field">
    <label htmlFor={id}>{label}</label>
    <div className="rupiah-input">
      <span aria-hidden="true">Rp</span>
      <input id={id} type="text" inputMode="numeric" required={!optional} disabled={disabled}
        value={value} autoComplete="off" placeholder={hint?'Belum dipakai':'0'}
        aria-describedby={id+'-value'+(hint?' '+id+'-hint':'')}
        onKeyDown={e=>{if(e.key==='Enter')setSeen(true)}}
        aria-invalid={invalid&&seen} onBlur={()=>setSeen(true)} onChange={e=>onChange(e.target.value)}/>
    </div>
    <small id={id+'-value'} aria-live="polite" aria-atomic="true" className={invalid&&seen?'negative':''}>
      {n===undefined?invalid&&seen?'Gunakan rupiah bulat, misalnya 150.000.':'':rupiah(n)}
    </small>
    {hint&&<small id={id+'-hint'}>{hint}</small>}
  </div>
}
export function TextField({label,value,onChange,optional,disabled,long}:InputProps&{long?:boolean}){
  const props={value,disabled,required:!optional,autoComplete:'off',maxLength:long?500:100}
  return <label>{label}{long
    ?<textarea {...props} rows={3} onChange={e=>onChange(e.target.value)}/>
    :<input {...props} onChange={e=>onChange(e.target.value)}/>}</label>
}
export function DayField({label,value,onChange,optional,disabled,min,max}:InputProps&{min?:string,max?:string}){
  return <label>{label}<input type="date" required={!optional} min={min} max={max} disabled={disabled} value={value} onChange={e=>onChange(e.target.value)}/></label>
}
export function Problem({error}:{error:string}){
  return error?<div role="alert"><CircleAlert/><span>{error}</span></div>:null
}
export function Submit({error,writing,children,disabled}:{error:string,writing:boolean,children:ReactNode,disabled?:boolean}){
  return <><Problem error={error}/><button type="submit" className="primary" disabled={writing||disabled}>{writing?'Menyimpan…':children}</button></>
}
export function TotalLine({label,value}:{label:string,value:number}){
  return <div className="line"><span>{label}</span><strong className="money">{rupiah(value)}</strong></div>
}
