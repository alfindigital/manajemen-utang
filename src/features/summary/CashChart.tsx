import {useId} from 'react'
import type {Projection} from '../../domain/projection'
import {calendar,formatDay} from '../../domain/day'

export function CashChart({p}:{p:Projection}){
  const id=useId().replaceAll(':','')
  if(!p.rows.length||p.available===null||p.after===null)return null
  const high=p.available,low=Math.min(0,p.after)
  const y=(value:number)=>Math.round(9+73*(high-value)/(high-low||1))
  const last=p.rows[p.rows.length-1].day
  const offset=(day:string)=>(+calendar(day)-+calendar(p.query.today))/86400000
  const x=(day:string)=>Math.round(5+310*(offset(day)+1)/(offset(last)+1.55))
  const path=`M5 ${y(high)}`+p.rows.map(r=>`H${x(r.day)}V${y(r.after!)}`).join('')+'H315'
  const zero=y(0)
  const gap=p.firstGap
  return <figure className="trajectory" aria-hidden="true">
    <svg viewBox="0 0 320 92" preserveAspectRatio="none">
      <defs>
        <linearGradient id={id+'fill'} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3FC58F" stopOpacity=".25"/>
          <stop offset="100%" stopColor="#3FC58F" stopOpacity=".04"/>
        </linearGradient>
        <clipPath id={id+'top'}><rect width="320" height={zero}/></clipPath>
        <clipPath id={id+'bottom'}><rect y={zero} width="320" height={92-zero}/></clipPath>
      </defs>
      <path d={path+`V${zero}H5Z`} clipPath={`url(#${id}top)`} fill={`url(#${id}fill)`}/>
      <path d={path+`V${zero}H5Z`} clipPath={`url(#${id}bottom)`} fill="#ffdcd1"/>
      <path d={`M4 ${zero}H316`} stroke="#809793" strokeDasharray="3 4"/>
      <g strokeWidth="2.4" fill="none" strokeLinejoin="round">
        <path d={path} stroke="#007163" clipPath={`url(#${id}top)`}/>
        <path d={path} stroke="#A62820" clipPath={`url(#${id}bottom)`}/>
      </g>
      <path d={`M5 ${y(high)}h.1`} strokeWidth="6" stroke="#007163" strokeLinecap="round"/>
      {gap&&<path d={`M${x(gap.day)} ${y(-gap.amount)}h.1`} strokeWidth="8" stroke="#A62820" strokeLinecap="round"/>}
    </svg>
    <figcaption><small>Saldo awal</small><small>Proyeksi kas</small><small>{formatDay(last)}</small></figcaption>
  </figure>
}
