import {ensure} from '../domain/errors'
import {type Book,type ProfileId,active,newProfile,type Step,step} from '../domain/model'

export function saveProfile(book:Book,id:ProfileId){
  ensure(!book.profiles.some(p=>p.id===id),'DUPLICATE_CONFLICT')
  book.profiles.push(newProfile(id))
  switchProfile(book,id)
}
export function switchProfile(book:Book,id:ProfileId){
  ensure(book.profiles.some(p=>p.id===id),'PROFILE_MISMATCH')
  book.activeProfileId=id
}
export function confirmStep(book:Book,name:Step,entered:boolean){
  active(book).checks[name]=entered?'entered':'none'
}
export function pendingStep(book:Book){
  return step.options.find(k=>active(book).checks[k]==='pending')
}
