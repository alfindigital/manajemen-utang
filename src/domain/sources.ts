import {add} from './money'
import type {Need} from './projection'
type Leg={accountId:string,amount:number,blocked?:boolean,incomplete?:boolean}
export type SourceGap={accountId:string,status:'ready'|'blocked'|'incomplete',day:string|null,amount:number|null,
  available:number,need:number,endGap:number|null}
export function sourceGaps(needs:Need[],shares:Leg[]):SourceGap[]{
  const groups=new Map<string,Map<string,number>>()
  for(const n of needs){
    if(!n.sourceId)continue
    const rows=groups.get(n.sourceId)??new Map<string,number>()
    rows.set(n.day,add(rows.get(n.day)??0,n.remaining))
    groups.set(n.sourceId,rows)
  }
  return shares.map(leg=>{
    const {amount:available,accountId}=leg
    const status=leg.blocked?'blocked':leg.incomplete?'incomplete':'ready'
    let day:string|null=null
    let amount=status==='ready'?0:null
    let need=0,total=0
    const group=groups.get(accountId)
    if(group)for(const date of [...group.keys()].sort()){
      total=add(total,group.get(date)!)
      if(!day&&total>available&&status==='ready'){day=date;amount=total-available;need=total}
    }
    return {accountId,available,status,day,amount,need:day?need:total,endGap:status==='ready'?Math.max(0,total-available):null}
  })
}
