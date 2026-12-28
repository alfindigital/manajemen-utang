import { DomainError,ensure } from '../domain/errors'
import { sameVersion,revisionSchema,type Revision } from '../domain/model'
import { readHeader } from './crypto'

export type Slot={revision:Revision,data:Uint8Array,restorePending?:boolean}
const TABLE='books'
function database():Promise<IDBDatabase>{
  return new Promise((resolve,reject)=>{
    const fail=()=>reject(new DomainError('STORAGE_UNAVAILABLE'))
    try{
      ensure(window.isSecureContext && window.crypto?.subtle && indexedDB,'STORAGE_UNAVAILABLE')
      const req=indexedDB.open('local-ledger',1)
      let blocked=false
      req.onupgradeneeded=()=>req.result.createObjectStore(TABLE)
      req.onerror=fail
      req.onblocked=()=>{blocked=true;fail()}
      req.onsuccess=()=>{
        const db=req.result
        if(blocked){db.close();return}
        db.onversionchange=()=>db.close()
        resolve(db)
      }
    }catch{fail()}
  })
}
function storageError(err:unknown) {
  if(err instanceof DomainError)return err
  if(err instanceof DOMException && err.name==='QuotaExceededError')return new DomainError('QUOTA_EXCEEDED')
  return new DomainError('WRITE_FAILED')
}
export async function transaction<T>(mode:IDBTransactionMode,run:(store:IDBObjectStore,done:(result:T)=>void,fail:(error:unknown)=>void)=>void) {
  const db=await database()
  try {
    return await new Promise<T>((resolve,reject)=>{
      const tx=db.transaction(TABLE,mode)
      let value:T, error:unknown
      tx.oncomplete=()=>resolve(value)
      tx.onabort=()=>reject(storageError(error??tx.error))
      const fail=(e:unknown)=>{error=e;tx.abort()}
      try{run(tx.objectStore(TABLE),result=>{value=result},fail)}
      catch(e){fail(e)}
    })
  }catch(e){throw storageError(e)}
  finally{db.close()}
}
export function checkedSlot(input:unknown):Slot|null{
  if(input===undefined)return null
  const slot=input as Slot
  // A pending write has a separate authentication record. Let recovery handle a damaged header.
  if(slot?.restorePending===true&&revisionSchema.safeParse(slot.revision).success)return slot
  ensure(slot?.data instanceof Uint8Array && slot.revision,'INVALID_BOOK')
  const head=readHeader(slot.data)
  ensure(head.purpose==='local'&&head.revision&&sameVersion(head.revision,slot.revision),'INVALID_BOOK')
  return slot
}
export function readSlot(){
  return transaction<Slot|null>('readonly',(store,done,fail)=>{
    const req=store.get('active')
    req.onsuccess=()=>{try{done(checkedSlot(req.result))}catch(e){fail(e)}}
  })
}
export function lastReceipt(){
  return transaction<unknown>('readonly',(store,done)=>{
    const req=store.get('verified')
    req.onsuccess=()=>done(req.result)
  })
}
export function ifCurrent(expected:Revision|null,action:(store:IDBObjectStore,previous:Slot|null)=>void,allowed=()=>true){
  return transaction<void>('readwrite',(store,done,fail)=>{
    const req=store.get('active')
    req.onsuccess=()=>{
      try{
        ensure(allowed(),'LOCKED')
        const before=checkedSlot(req.result)
        ensure(!before?.restorePending,'LOCKED')
        ensure(expected?before&&sameVersion(expected,before.revision):!before,'STALE_REVISION')
        action(store,before)
        done()
      }catch(e){fail(e)}
    }
  })
}
export function writeActive(expected:Revision|null,data:Uint8Array,allowed=()=>true){
  const revision=readHeader(data).revision
  ensure(revision,'INVALID_BOOK')
  return ifCurrent(expected,(store)=>store.put({revision,data},'active'),allowed)
}

type Recovery={revision:Revision,previous:Slot|null,salt:string,proof:unknown}
export function stageSlot(expected:Revision|null,data:Uint8Array,proof:unknown,allowed:()=>boolean){
  const {revision,salt}=readHeader(data)
  ensure(revision,'INVALID_BOOK')
  return ifCurrent(expected,(store,previous)=>{
    const record:Recovery={previous,revision,salt,proof}
    store.put(record,'recovery')
    store.put({revision,data,restorePending:true},'active')
  },allowed)
}
export function readRecovery(revision:Revision){
  return transaction<Recovery>('readonly',(store,done,fail)=>{
    const req=store.get('recovery')
    req.onsuccess=()=>{
      try{
        const record=req.result as Recovery
        ensure(record?.revision&&sameVersion(record.revision,revision),'STALE_REVISION')
        ensure(record.previous===null||record.previous&&!record.previous.restorePending,'INVALID_BOOK')
        done(record)
      }catch(e){fail(e)}
    }
  })
}
export function finishSlot(revision:Revision,next:Slot|null,verified:boolean,allowed:()=>boolean){
  return transaction<void>('readwrite',(store,done,fail)=>{
    const query=store.get('active')
    query.onsuccess=()=>{
      try{
        ensure(allowed(),'LOCKED')
        const current=checkedSlot(query.result)
        ensure(current?.restorePending&&sameVersion(revision,current.revision),'STALE_REVISION')
        if(verified){
          ensure(next&&current.data.length===next.data.length&&
            current.data.every((v,i)=>v===next.data[i]),'STALE_REVISION')
          store.delete('verified')
        }
        if(next)store.put({revision:next.revision,data:next.data},'active')
        else store.delete('active')
        store.delete('recovery')
        done()
      }catch(e){fail(e)}
    }
  })
}
