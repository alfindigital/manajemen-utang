import {type Book,type Movement} from '../domain/model'
import {DomainError} from '../domain/errors'
import {billIndex} from '../domain/bills'
import {accountsOf,available,shareOf,pendingFor} from '../domain/accounts'
import {sum} from '../domain/money'
import {encodeBackup,readBackup} from '../storage/backup'

export const exportBackup=encodeBackup
function latest(moves:Movement[]){
  return moves.reduce<Movement|undefined>((prior,m)=>!prior||m.happenedOn>=prior.happenedOn?m:prior,undefined)
}
export function describeBook(book:Book){
  return book.profiles.map(({id})=>{
    const rows=billIndex(book,id)
    const moves=book.movements.filter(m=>m.profileId===id)
    const reversed=new Set(moves.map(m=>m.reversesId))
    const payments=moves.filter(m=>m.target&&!m.reversesId&&!reversed.has(m.id))
    const accounts=accountsOf(book,id).map(a=>({name:a.label,share:shareOf(a,id)!,pending:!!pendingFor(book,a.id)}))
    return {
      id,accounts,allocation:available(book,id),billCount:rows.length,
      debt:sum(rows.filter(r=>r.agreement.direction==='payable').map(r=>r.rest)),
      receivable:sum(rows.filter(r=>r.agreement.direction==='receivable').map(r=>r.rest)),
      movementCount:moves.length,lastPayment:latest(payments),lastMovement:latest(moves),
    }
  })
}
export async function inspectBackup(file:Blob,password:string){
  try{
    const {book,exportedAt}=await readBackup(file,password)
    const profiles=describeBook(book)
    return {ok:true as const,book,summary:{exportedAt,profiles,profileCount:profiles.length}}
  } catch(error){
    const code=error instanceof DomainError&&(error.code==='FILE_TOO_LARGE'||error.code==='UNSUPPORTED_VERSION')
      ?error.code:'INVALID_BACKUP' as const
    return {ok:false as const,code}
  }
}
export type BackupView=Extract<Awaited<ReturnType<typeof inspectBackup>>,{ok:true}>
