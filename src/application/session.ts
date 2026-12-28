import { type Zone } from '../domain/day'
import { ensure,DomainError,messageOf } from '../domain/errors'
import { type Book,type ProfileId,type Revision,newBook,uid,sameVersion } from '../domain/model'
import { readSlot,writeActive,lastReceipt,ifCurrent } from '../storage/books'
import { createKey,keyFor,open,seal,openReceipt,sealReceipt,type Key,type Verified } from '../storage/crypto'
import { validateBook } from '../storage/schema'
import { commit } from './commit'
import type { Command } from './commands'
import type { BackupView } from './backup'
import { restoreBackup,verifyRestoration } from './restore'

export type RestoreResult='restored'|'reverted'
type OpenState={status:'open',book:Book,size:number,stale:boolean,writing:boolean,verified?:Verified,outcome?:RestoreResult}
type State=OpenState|{status:'checking'|'locked'}|{status:'empty',review?:boolean,writing?:boolean,reverted?:boolean}|{status:'error',message:string}
export const IDLE=300_000
let state:State={status:'checking'}
let key:Key|undefined
let generation=0
let last=Date.now()
let channel:BroadcastChannel|undefined
const listeners=new Set<()=>void>()
export function subscribe(listener:()=>void){
  listeners.add(listener)
  return ()=>{listeners.delete(listener)}
}
export const snapshot=()=>state
function update(next:State){
  state=next
  for (const listener of listeners)listener()
}
function broadcast(value:'changed'|'lock'){
  try{channel?.postMessage(value)}catch{/* Each write also checks the stored version. */}
}
export async function detect(){
  const token=++generation
  key=undefined
  update({status:'checking'})
  try{
    const slot=await readSlot()
    if(token===generation)update({status:slot?'locked':'empty'})
  }catch(e){
    if(token===generation)update({status:'error',message:messageOf(e)})
  }
}
export function lock(all=true){
  generation++
  key=undefined
  update({status:'locked'})
  if(all)broadcast('lock')
}
function live(){
  if(state.status==='open' && Date.now()-last>=IDLE) lock(false)
  if(state.status==='empty'&&state.review&&Date.now()-last>=IDLE)void detect()
  return state.status==='open' && !!key
}
function activate(book:Book,access:Key,size:number,outcome?:RestoreResult){
  last=Date.now()
  key=access
  update({status:'open',book,size,stale:false,writing:false,outcome})
  const token=generation
  void lastReceipt().then(record=>openReceipt(record,access)).then(verified=>{
    if(verified&&token===generation&&state.status==='open'&&key===access&&
      verified.revision.epoch===state.book.revision.epoch&&!state.verified)update({...state,verified})
  }).catch(()=>undefined)
}
export function currentVersion(book:Book){
  return live()&&state.status==='open'&&!state.stale&&!state.writing&&state.book===book
}
async function storedVersion(expected:Revision|null){
  const slot=await readSlot()
  return expected?!!slot&&!slot.restorePending&&sameVersion(expected,slot.revision):slot===null
}
// Notices are optional. Another tab can commit while encryption or file inspection runs.
export async function requireCurrent(book?:Book){
  const token=generation
  const stored=await storedVersion(book?.revision??null)
  live()
  ensure(token===generation,'LOCKED')
  if(book){
    ensure(currentVersion(book),'STALE_REVISION')
    if(!stored&&state.status==='open')update({...state,stale:true})
  }else ensure(state.status==='empty'&&state.review&&!state.writing,'STALE_REVISION')
  ensure(stored,'STALE_REVISION')
}
export async function rememberVerification(book:Book,backup:Book){
  ensure(currentVersion(book)&&key,'STALE_REVISION')
  if(book.bookId!==backup.bookId||!sameVersion(book.revision,backup.revision)||
    JSON.stringify(book)!==JSON.stringify(backup))return 'different'
  const verified={revision:book.revision,checkedAt:new Date().toISOString()}
  const record=await sealReceipt(verified,key)
  try{
    await ifCurrent(book.revision,store=>store.put(record,'verified'),()=>currentVersion(book))
  }catch(error){
    if(!(error instanceof DomainError)||!['QUOTA_EXCEEDED','WRITE_FAILED'].includes(error.code))throw error
    // The file was already opened and compared. Only the local receipt failed.
    await requireCurrent(book)
    return 'unrecorded'
  }
  if(currentVersion(book)&&state.status==='open')update({...state,verified})
  return 'verified'
}
export async function createBook(profile:ProfileId,zone:Zone,secret:string){
  ensure(state.status==='empty','STALE_REVISION')
  const token=generation
  const book=validateBook(newBook(profile,zone))
  const access=await createKey(secret,'local')
  const bytes=await seal(book,access)
  await writeActive(null,bytes,()=>token===generation)
  if(token===generation)activate(book,access,bytes.length)
  broadcast('changed')
  void navigator.storage?.persist?.().catch(()=>false)
}
export async function unlock(secret:string){
  ensure(state.status==='locked','LOCKED')
  const token=generation
  const slot=await readSlot()
  ensure(slot,'INVALID_BOOK')
  if(slot.restorePending){
    const result=await verifyRestoration(slot,secret,()=>token===generation)
    ensure(await storedVersion(result.book?.revision??null),'STALE_REVISION')
    if(token===generation){
      if(result.book)activate(result.book,result.access,result.size,result.reverted?'reverted':'restored')
      else update({status:'empty',reverted:true})
    }
    broadcast('changed')
    return
  }
  const access=await keyFor(secret,slot.data,'local')
  const book=await open(slot.data,access)
  ensure(await storedVersion(book.revision),'STALE_REVISION')
  if(token===generation)activate(book,access,slot.data.length)
}
export function guardPreview(){
  if(state.status==='empty'){
    last=Date.now()
    update({...state,review:true})
    return
  }
  ensure(live()&&state.status==='open','LOCKED')
  ensure(!state.stale&&!state.writing,'STALE_REVISION')
}
export async function restore(preview:BackupView,expected:Revision|null,confirmed:boolean,secret?:string){
  const token=generation
  ensure(state.status==='empty'||(live()&&state.status==='open'&&key),'LOCKED')
  const existing=state.status==='open'
  ensure(!state.writing,'WRITE_FAILED')
  if(state.status==='open')ensure(expected&&sameVersion(expected,state.book.revision)&&!state.stale,'STALE_REVISION')
  else ensure(!expected&&secret&&state.review,'LOCKED')
  ensure(confirmed,'INCOMPLETE')
  const allowed=()=>{
    const valid=live()
    return token===generation&&(existing?valid:state.status==='empty'&&!!state.review)
  }
  update({...state,writing:true})
  try{
    const access=existing?key!:await createKey(secret!,'local')
    const result=await restoreBackup({preview,expected,confirmed},access,allowed)
    if(allowed()){
      generation++
      activate(result.book,result.access,result.size,'restored')
      void navigator.storage?.persist?.().catch(()=>false)
    }
    broadcast('changed')
  }catch(err){
    if(token===generation){
      const persisted=await readSlot().catch(()=>undefined)
      if(token===generation){
        if(persisted===undefined||persisted?.restorePending||(!existing&&persisted))await detect()
        else if(state.status==='open')update({...state,writing:false,stale:!persisted||!sameVersion(state.book.revision,persisted.revision)})
        else if(state.status==='empty')update({...state,writing:false})
      }
    }
    throw err
  }
}
export async function save(command:Command,operationId:string=uid()){
  ensure(live() && state.status==='open' && key,'LOCKED')
  ensure(!state.writing,'WRITE_FAILED')
  ensure(!state.stale,'STALE_REVISION')
  const {book}=state
  const token=generation
  const allowed=()=>generation===token && live()
  update({...state,writing:true})
  const result=await commit({command,operationId,expected:book.revision,profileId:book.activeProfileId},key,allowed,book)
  if(result.ok)broadcast('changed')
  ensure(allowed(),'LOCKED')
  if(!result.ok){
    update({...state,writing:false,stale:state.stale||result.code==='STALE_REVISION'})
    throw new DomainError(result.code,result.detail)
  }
  update({status:'open',book:result.book,writing:false,stale:false,size:result.size,verified:state.verified})
  return result.data
}
export async function checkVersion(){
  if(state.status==='empty'){
    if(state.writing)return
    const token=generation
    try{if(await readSlot() && token===generation && state.status==='empty')lock(false)}catch{await detect()}
    return
  }
  if(state.status!=='open'||!live()||state.writing)return
  const current=state
  try{
    const slot=await readSlot()
    if(state!==current)return
    if(!slot||slot.restorePending||slot.revision.epoch!==current.book.revision.epoch){lock(false);return}
    if(!sameVersion(slot.revision,current.book.revision))update({...current,stale:true})
  }catch{if(state===current)lock(false)}
}
export function watchSession(){
  try{
    channel=new BroadcastChannel('ledger-notice')
    channel.onmessage=({data})=>{
      if(data==='lock' && (state.status==='open'||state.status==='locked')) lock(false)
      else if(data==='changed')void checkVersion()
    }
  }catch{/* Version checks work without this optional notification. */}
  const use=()=>{if(live()||(state.status==='empty'&&state.review))last=Date.now()}
  const actions=['pointerdown','keydown','wheel','touchstart']
  actions.forEach(t=>window.addEventListener(t,use,{passive:true,capture:true}))
  const hide=()=>{document.documentElement.setAttribute('data-hidden','')}
  const show=()=>{
    if(document.hidden){hide();return}
    live()
    void checkVersion()
    requestAnimationFrame(()=>{if(!document.hidden)document.documentElement.removeAttribute('data-hidden')})
  }
  document.addEventListener('visibilitychange',show)
  window.addEventListener('pagehide',hide)
  window.addEventListener('pageshow',show)
  window.addEventListener('focus',show)
  const timer=window.setInterval(live,1000)
  void detect()
  return ()=>{
    actions.forEach(t=>window.removeEventListener(t,use,true))
    document.removeEventListener('visibilitychange',show)
    window.removeEventListener('pagehide',hide)
    window.removeEventListener('pageshow',show)
    window.removeEventListener('focus',show)
    clearInterval(timer)
    channel?.close()
  }
}
