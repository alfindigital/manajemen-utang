import {useId} from 'react'
import {profileName,type Impact,type Parts} from '../../domain/model'
import {accountsOf,shareOf} from '../../domain/accounts'
import {rupiah} from '../../domain/money'
import {useScreen} from '../../ui/context'
import {TextField,AmountField,asMoney} from '../../ui/Fields'

export type TermsInput={sourceId:string,impact:Impact,impactNote:string}
export const termsOf=(v?:Partial<TermsInput>):TermsInput=>({
  sourceId:v?.sourceId??'',impact:v?.impact??'unknown',impactNote:v?.impactNote??'',
})
export function AccountSelect({label='Rekening',value,onChange,optional=false,disabled=false,except}:{
  label?:string,value:string,onChange:(id:string)=>void,optional?:boolean,disabled?:boolean,except?:string,
}){
  const {book,profile}=useScreen()
  const items=accountsOf(book).filter(a=>a.id!==except)
  const id=useId()
  const selected=items.find(a=>a.id===value)
  const counts=new Map<string,number>()
  for(const item of items)counts.set(item.label,(counts.get(item.label)??0)+1)
  return <div className="account-choice">
    <label htmlFor={id}>{label}</label>
    <select id={id} value={value} onChange={e=>onChange(e.target.value)} required={!optional} disabled={disabled}
      aria-describedby={selected?id+'-share':undefined}>
      <option value="">{optional?'Bebas pilih saat membayar':'Pilih rekening'}</option>
      {items.map((a,i)=><option key={a.id} value={a.id}>{a.label}{counts.get(a.label)!>1?' · '+(i+1):''}</option>)}
    </select>
    {selected&&<small id={id+'-share'} aria-live="polite">
      {selected.label} · Bagian {profileName[profile.id]} <strong className="money">{rupiah(shareOf(selected,profile.id)!)}</strong>
    </small>}
  </div>
}
export function Terms({value,onChange}:{value:TermsInput,onChange:(v:Partial<TermsInput>)=>void}){
  return <div className="stack">
    <div>
      <AccountSelect label="Rekening wajib" value={value.sourceId} optional onChange={sourceId=>onChange({sourceId})}/>
      <small>Pilih jika pembayaran harus dari rekening tertentu, seperti autodebet.</small>
    </div>
    <label>Dampak keterlambatan
      <select value={value.impact} onChange={e=>onChange({impact:e.target.value as Impact})}>
        <option value="unknown">Belum dinilai</option><option value="normal">Biasa</option><option value="high">Tinggi</option>
      </select>
    </label>
    {value.impact!=='unknown'&&<TextField label="Alasan dampak (opsional)" value={value.impactNote} optional long onChange={impactNote=>onChange({impactNote})}/>}
  </div>
}
export function termsValue(value:TermsInput){
  return {sourceId:value.sourceId||undefined,impact:value.impact,impactNote:value.impact!=='unknown'?value.impactNote.trim()||undefined:undefined}
}
export type Breakdown={principal:string,interest:string,fees:string}
export const partLabels={principal:'Pokok',interest:'Bunga',fees:'Biaya dan denda'}
export function readParts(parts:Breakdown){
  const result:Parts={}
  for(const k of Object.keys(parts) as Array<keyof Parts>)if(parts[k]!=='')result[k]=asMoney(parts[k],true)
  return Object.keys(result).length?result:undefined
}
export function PartFields({parts,change}:{parts:Breakdown,change:(p:Breakdown)=>void}){
  return <details className="breakdown">
    <summary>Rincian tagihan</summary>
    <div className="stack">
      <small>Isi yang tertera di tagihan resmi. Biarkan kosong jika belum dirinci. Isi 0 jika nilainya memang nol.</small>
      {(Object.keys(partLabels) as Array<keyof Parts>).map(k=><AmountField key={k} label={partLabels[k]} value={parts[k]} optional onChange={v=>change({...parts,[k]:v})}/>)}
    </div>
  </details>
}
