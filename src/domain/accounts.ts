import {ensure} from './errors'
import {findById,uid,type Book,type Account,type ProfileId,type Share} from './model'
import {amount,sum,add} from './money'

export function allocate(balance:number,parts:Share[]){
  amount(balance,true)
  ensure(parts.length>0,'INCOMPLETE')
  ensure(new Set(parts.map(p=>p.profileId)).size===parts.length,'OVER_ALLOCATED')
  const total=sum(parts.map(s=>amount(s.amount,true)))
  ensure(total<=balance,'OVER_ALLOCATED')
  return {shares:parts.map(s=>({...s})),unassigned:balance-total}
}
export function shareOf(a:Account,p:ProfileId){
  return a.shares.find(s=>s.profileId===p)?.amount
}
export function accountsOf(book:Book,p=book.activeProfileId){
  return book.accounts.filter(a=>shareOf(a,p)!==undefined)
}
export function available(book:Book,p=book.activeProfileId){
  return sum(book.accounts.map(a=>shareOf(a,p)??0))
}
export function source(book:Book,id:string,p=book.activeProfileId){
  const account=book.accounts.find(a=>a.id===id)
  ensure(account&&shareOf(account,p)!==undefined,'SOURCE_MISMATCH')
  return account
}
function checkedShares(book:Book,balance:number,shares:Share[]){
  for(const s of shares)findById(book.profiles,s.profileId)
  ensure(shares.some(s=>s.profileId===book.activeProfileId),'PROFILE_MISMATCH')
  return allocate(balance,shares).shares
}
export type NewAccount={label:string,balance:number,shares:Share[],confirmDuplicate?:boolean}
export function saveAccount(book:Book,input:NewAccount){
  const label=input.label.trim()
  ensure(label.length>0&&label.length<=100,'INVALID_NAME')
  ensure(input.confirmDuplicate || !book.accounts.some(a=>a.label.toLowerCase()===label.toLowerCase()),
    'DUPLICATE_CONFLICT','Rekening dengan nama ini sudah ada. Gunakan rekening lama atau konfirmasi rekening lain.')
  const shares=checkedShares(book,input.balance,input.shares)
  const account={id:uid(),label,balance:input.balance,verifiedAt:new Date().toISOString(),stateVersion:0,shares}
  book.accounts.push(account)
  return account
}
export function bump(account:Account){
  account.stateVersion=add(account.stateVersion,1)
}
export function pendingFor(book:Book,id:string){
  return book.observations.find(o=>o.accountId===id&&o.state==='pending')
}
export function readyAccount(book:Book,id:string){
  ensure(!pendingFor(book,id),'RECONCILIATION_REQUIRED')
  return source(book,id)
}
export function assign(book:Book,accountId:string,parts:Share[]){
  const account=findById(book.accounts,accountId)
  ensure(!pendingFor(book,accountId),'RECONCILIATION_REQUIRED')
  ensure(account.shares.every(s=>parts.some(p=>p.profileId===s.profileId)),'PROFILE_MISMATCH')
  const shares=checkedShares(book,account.balance,parts)
  account.shares=shares
  bump(account)
  return account
}
