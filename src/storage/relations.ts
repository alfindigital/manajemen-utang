import {type Book,type Movement} from '../domain/model'
import {ensure} from '../domain/errors'
import {hasDay,occurrenceKey} from '../domain/schedules'
import {shareOf} from '../domain/accounts'
import {add} from '../domain/money'

export function validateReconciliation(book:Book){
  const accounts=new Map(book.accounts.map(a=>[a.id,a]))
  const observations=new Map(book.observations.map(o=>[o.id,o]))
  const bills=new Map(book.bills.map(b=>[b.id,b]))
  const moves=new Map(book.movements.map(m=>[m.id,m]))
  const pending=new Set<string>()
  ensure(observations.size===book.observations.length,'INVALID_BOOK')
  const matches=new Set<string>(),evidence=new Set<string>()
  const used=new Map<string,number>(),linked=new Map<string,number>()
  for(const m of book.matches){
    const a=accounts.get(m.accountId)
    const code=m.evidenceId.trim().toLowerCase()
    ensure(a&&shareOf(a,m.profileId)!==undefined&&m.reason.trim()&&code&&!evidence.has(code)&&!matches.has(m.id),'INVALID_BOOK')
    matches.add(m.id)
    evidence.add(code)
    let effect=0
    if(m.kind==='opening'){
      const bill=bills.get(m.target)
      ensure(bill&&bill.profileId===m.profileId&&!m.movementId,'INVALID_BOOK')
      const claimed=add(used.get(bill.id)??0,m.amount)
      ensure(claimed<=bill.openingPaid,'INVALID_BOOK')
      used.set(bill.id,claimed)
    }else if(m.kind==='transfer'){
      const move=moves.get(m.movementId??'')
      ensure(move&&!move.reversesId&&move.profileId===m.profileId&&move.transferId===m.target&&move.accountId===m.accountId&&
        move.balanceEffect==='covered'&&move.amount===m.amount&&move.kind==='in'&&!used.has(move.id),'INVALID_BOOK')
      effect=move.amount
      used.set(move.id,m.amount)
    }else{
      const move=moves.get(m.movementId??'')
      ensure(move&&!move.reversesId&&move.profileId===m.profileId&&move.accountId===m.accountId&&move.target===m.target,'INVALID_BOOK')
      const claimed=add(used.get(move.id)??0,m.amount)
      ensure(claimed<=move.amount,'INVALID_BOOK')
      used.set(move.id,claimed)
      if(m.kind==='newly_found'){
        ensure(move.amount===m.amount&&move.balanceEffect==='covered'&&move.happenedOn===m.happenedOn,'INVALID_BOOK')
        effect=move.kind==='in'?m.amount:-m.amount
      }
    }
    if(m.observationId){
      const o=observations.get(m.observationId)
      ensure(o?.state==='resolved'&&o.accountId===m.accountId,'INVALID_BOOK')
      linked.set(o.id,add(linked.get(o.id)??0,effect))
    }
  }
  for(const m of book.movements){
    if(m.balanceEffect==='covered'&&!m.reversesId&&!m.replacesId)ensure(used.get(m.id)===m.amount,'INVALID_BOOK')
  }
  for(const o of book.observations){
    const a=accounts.get(o.accountId)
    ensure(a&&o.delta!==0&&o.observedBalance-o.previousBalance===o.delta,'INVALID_BOOK')
    if(o.state==='pending'){
      ensure(!pending.has(a.id)&&!o.closedAt&&!o.reason&&o.adjustment===undefined,'INVALID_BOOK')
      ensure(o.accountVersionAtOpen===a.stateVersion&&o.previousBalance===a.balance,'INVALID_BOOK')
      pending.add(a.id)
    }else{
      ensure(o.reason?.trim()&&o.closedAt,'INVALID_BOOK')
      if(o.state==='resolved')ensure(o.adjustment!==undefined&&add(o.adjustment,linked.get(o.id)??0)===o.delta,'INVALID_BOOK')
    }
  }
}

export function validateMovements(book:Book){
  const accounts=new Map(book.accounts.map(a=>[a.id,a]))
  const bills=new Map(book.bills.map(b=>[b.id,b]))
  const agreements=new Map(book.agreements.map(a=>[a.id,a]))
  const schedules=new Map(book.schedules.map(s=>[s.id,s]))
  const changes=new Map(book.exceptions.map(e=>[occurrenceKey(e.scheduleId,e.dueOn),e.amountOverride]))
  const amounts=new Map<string,number>()
  const prior=new Map<string,Movement>()
  const transfers=new Map(book.transfers.map(t=>[t.id,t]))
  const legs=new Set<string>()
  ensure(transfers.size===book.transfers.length,'INVALID_BOOK')
  const reversed=new Set<string>()
  const replaced=new Set<string>()
  for(const m of book.movements){
    if(m.reversesId||m.replacesId){
      const id=m.reversesId??m.replacesId!
      const first=prior.get(id)
      ensure(first&&!first.reversesId&&m.reason?.trim()&&first.profileId===m.profileId&&first.target===m.target&&
        first.reminder===m.reminder&&first.agreementId===m.agreementId&&first.balanceEffect===m.balanceEffect,'INVALID_BOOK')
      if(m.reversesId){
        ensure(!m.replacesId&&!reversed.has(id)&&first.kind!==m.kind&&first.accountId===m.accountId&&first.amount===m.amount,'INVALID_BOOK')
        reversed.add(id)
      }else{
        ensure(reversed.has(id)&&!replaced.has(id)&&first.kind===m.kind,'INVALID_BOOK')
        replaced.add(id)
      }
    }
    prior.set(m.id,m)
    if(m.transferId){
      const t=transfers.get(m.transferId)
      ensure(t&&t.profileId===m.profileId&&t.amount===m.amount&&!m.target&&!m.reminder&&!m.agreementId&&!m.replacesId,'INVALID_BOOK')
      if(m.reversesId)ensure(prior.get(m.reversesId)?.transferId===t.id,'INVALID_BOOK')
      const key=t.id+'-'+m.kind+(m.reversesId?'-undo':'')
      ensure(!legs.has(key),'INVALID_BOOK')
      legs.add(key)
      const incoming=m.reversesId?m.kind==='out':m.kind==='in'
      ensure(m.accountId===(incoming?t.toId:t.fromId),'INVALID_BOOK')
      if(!m.reversesId)ensure(m.happenedOn===(incoming?t.receivedOn:t.sentOn),'INVALID_BOOK')
    }
    const account=accounts.get(m.accountId)
    ensure(account&&shareOf(account,m.profileId)!==undefined,'INVALID_BOOK')
    const incoming=m.reversesId?m.kind==='out':m.kind==='in'
    if(m.agreementId){
      const a=agreements.get(m.agreementId)
      ensure(!m.target&&a&&a.profileId===m.profileId&&(a.direction==='payable')===incoming,'INVALID_BOOK')
    }
    const bill=m.target?bills.get(m.target):undefined
    if(bill){
      const agreement=agreements.get(bill.agreementId)
      ensure(bill.profileId===m.profileId && agreement && (agreement.direction==='receivable')===incoming,'INVALID_BOOK')
    }
    const event=m.reminder??(!bill?m.target:undefined)
    if(event){
      const [id,date]=event.split('@')
      const s=schedules.get(id)
      ensure(s&&s.profileId===m.profileId&&event===occurrenceKey(s.id,date)&&hasDay(s,date),'INVALID_BOOK')
      ensure((s.kind!=='expense')===incoming,'INVALID_BOOK')
      if(m.reminder)ensure(bill&&s.kind==='promise'&&s.billId===bill.id,'INVALID_BOOK')
      else ensure(s.kind!=='promise','INVALID_BOOK')
      const edit=changes.get(event)
      const n=add(amounts.get(event)??0,m.reversesId?-m.amount:m.amount)
      ensure(edit!==null&&n>=0&&n<=(edit??s.amount),'INVALID_BOOK')
      amounts.set(event,n)
    }
  }
  for(const t of book.transfers){
    const from=accounts.get(t.fromId),to=accounts.get(t.toId)
    ensure(t.fromId!==t.toId&&from&&to&&shareOf(from,t.profileId)!==undefined&&shareOf(to,t.profileId)!==undefined,'INVALID_BOOK')
    ensure(!t.receivedOn||t.receivedOn>=t.sentOn,'INVALID_BOOK')
    ensure(t.state==='reversed'||(t.state==='received')===!!t.receivedOn,'INVALID_BOOK')
    ensure(legs.has(t.id+'-out')&&legs.has(t.id+'-in')===!!t.receivedOn,'INVALID_BOOK')
    ensure(legs.has(t.id+'-in-undo')===(t.state==='reversed')&&legs.has(t.id+'-out-undo')===(t.state==='reversed'&&!!t.receivedOn),'INVALID_BOOK')
  }
}
