type OfflineState={offlineReady:boolean,waiting:boolean,preparing:boolean,version?:string}
let state:OfflineState={offlineReady:false,waiting:false,preparing:import.meta.env.PROD}
let registration:ServiceWorkerRegistration|undefined
const listeners=new Set<()=>void>()
export const offlineStatus=()=>state
export function watchOffline(fn:()=>void){
  listeners.add(fn)
  return ()=>{listeners.delete(fn)}
}
function update(change:Partial<OfflineState>){
  state={...state,...change}
  for(const fn of listeners)fn()
}
const entry=new URL(import.meta.url).pathname
type Response={ready?:boolean,version?:string,accepted?:boolean}
function request(worker:ServiceWorker,kind:'check'|'repair'|'activate'){
  return new Promise<Response>((resolve,reject)=>{
    const channel=new MessageChannel()
    const timer=window.setTimeout(()=>{channel.port1.close();reject()},12000)
    channel.port1.onmessage=e=>{clearTimeout(timer);channel.port1.close();resolve(e.data)}
    worker.postMessage({kind,entry},[channel.port2])
  })
}
let attempt=0
export async function checkOffline(repair=false){
  const worker=navigator.serviceWorker?.controller
  if(!worker)return
  const check=++attempt
  try{
    const result=await request(worker,repair?'repair':'check')
    if(check===attempt)update({preparing:false,offlineReady:!!result.ready,version:result.version,waiting:!!registration?.waiting})
  }catch{if(check===attempt)update({preparing:false,offlineReady:false})}
}
function follow(worker:ServiceWorker){
  const changed=()=>{
    if(worker.state==='installed'&&navigator.serviceWorker.controller)update({waiting:true})
    if(worker.state==='activated')void checkOffline()
    if(worker.state==='redundant'&&!navigator.serviceWorker.controller)update({preparing:false,offlineReady:false})
  }
  worker.addEventListener('statechange',changed)
  changed()
}
async function prepare(){
  if(!import.meta.env.PROD||!('serviceWorker' in navigator)||!window.isSecureContext){
    update({preparing:false})
    return
  }
  if(!state.offlineReady)update({preparing:true})
  try{
    registration=await navigator.serviceWorker.register('/sw.js',{scope:'/',updateViaCache:'none'})
    registration.onupdatefound=()=>{if(registration?.installing)follow(registration.installing)}
    if(registration.installing)follow(registration.installing)
    if(registration.waiting)update({waiting:true})
    if(navigator.serviceWorker.controller)await checkOffline()
    else if(!registration.active&&!registration.installing)update({preparing:false})
  }catch{
    if(navigator.serviceWorker.controller)await checkOffline()
    else update({preparing:false,offlineReady:false})
  }
}
export async function retryOffline(){
  if(navigator.serviceWorker?.controller){
    update({preparing:true})
    await checkOffline(true)
  }else await prepare()
}
export async function applyUpdate(){
  const worker=registration?.waiting
  if(!worker)return false
  const onChange=()=>window.location.reload()
  navigator.serviceWorker.addEventListener('controllerchange',onChange,{once:true})
  const accepted=await request(worker,'activate').then(r=>!!r.accepted,()=>false)
  if(!accepted)navigator.serviceWorker.removeEventListener('controllerchange',onChange)
  return accepted
}
export function registerOffline(){
  if('serviceWorker' in navigator){
    navigator.serviceWorker.addEventListener('controllerchange',()=>void checkOffline())
    addEventListener('online',()=>{if(!state.offlineReady)void retryOffline()})
    addEventListener('offline',()=>{
      if(navigator.serviceWorker.controller)void checkOffline()
      else update({preparing:false,offlineReady:false})
    })
    addEventListener('focus',()=>void checkOffline())
  }
  void prepare()
}
