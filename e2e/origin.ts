import {expect,type Page} from '@playwright/test'
import {staticServer,filesForApp} from '../scripts/server.mjs'

// The actual local server on a fresh port, stopped before every offline reload.
export async function isolatedOrigin(page:Page){
  const files=filesForApp()
  const server=staticServer(files)
  function offerUpdate(){
    const next=files.get('/sw.js')!.toString().replace(/"[0-9a-f]{16}"/g,'"1234567890abcdef"')
    files.set('/sw.js',Buffer.from(next))
  }
  await new Promise<void>((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve))
  const address=server.address()
  if(!address||typeof address==='string')throw Error('Missing test address')
  const stop=async()=>{
    if(!server.listening)return
    await new Promise<void>(resolve=>{
      server.close(()=>resolve())
      server.closeAllConnections()
    })
  }
  page.on('close',()=>void stop())
  async function disconnect(){
    await stop()
    // WebKit's protocol can reject an offline navigation before the worker gets it (Playwright #42775).
    if(page.context().browser()!.browserType().name()==='chromium')await page.context().setOffline(true)
    const disconnected=await page.evaluate(async()=>{
      try{await fetch('/uncached-probe',{cache:'no-store'});return false}catch{return true}
    })
    expect(disconnected).toBe(true)
  }
  return {url:`http://127.0.0.1:${address.port}/`,disconnect,offerUpdate}
}
