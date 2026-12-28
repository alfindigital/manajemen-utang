/// <reference lib="webworker" />
declare const STATIC_FILES:{url:string,integrity:string}[]
declare const STATIC_VERSION:string
const sw=self as unknown as ServiceWorkerGlobalScope
const prefix='buku-static-'
const cacheName=prefix+STATIC_VERSION
const paths=new Set(STATIC_FILES.map(file=>file.url))

async function populate(){
  const cache=await caches.open(cacheName)
  // addAll commits the entire batch together. A partial install must not become active.
  await cache.addAll(STATIC_FILES.map(({url,integrity})=>new Request(url,{
    integrity,cache:'reload',mode:'same-origin',credentials:'omit',redirect:'error',
  })))
}
async function complete(){
  const found=await (await caches.open(cacheName)).keys()
  const saved=new Set(found.map(request=>new URL(request.url).pathname))
  return saved.size===paths.size&&STATIC_FILES.every(f=>saved.has(f.url))
}
sw.addEventListener('install',event=>event.waitUntil(populate()))
sw.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const key of await caches.keys()){
      if(key.startsWith(prefix)&&key!==cacheName)await caches.delete(key)
    }
    await sw.clients.claim()
  })())
})
sw.addEventListener('fetch',event=>{
  const req=event.request
  if(req.method!=='GET')return
  const url=new URL(req.url)
  if(url.origin!==sw.location.origin)return
  if(url.search&&!(url.pathname==='/'&&url.search==='?demo'))return
  const path=url.pathname==='/'?'/index.html':url.pathname
  if(!paths.has(path))return
  event.respondWith((async()=>{
    const cached=await caches.match(path,{cacheName})
    return cached??fetch(req)
  })())
})
sw.addEventListener('message',event=>{
  const port=event.ports[0]
  if(!port||event.origin!==sw.location.origin)return
  event.waitUntil((async()=>{
    try{
      if(event.data?.kind==='activate'){
        const tabs=await sw.clients.matchAll({type:'window',includeUncontrolled:true})
        const onlyTab=tabs.length===1&&tabs[0].id===(event.source as Client)?.id
        if(onlyTab)await sw.skipWaiting()
        port.postMessage({accepted:onlyTab})
        return
      }
      if(event.data?.kind==='repair')await populate()
      const ready=paths.has(event.data?.entry)&&await complete()
      port.postMessage({ready,version:STATIC_VERSION})
    }catch{port.postMessage({ready:false})}
  })())
})
export {}
