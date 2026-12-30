import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {get} from 'node:http'
import {filesForApp,staticServer} from './server.mjs'

test('The local address serves public assets and rejects other paths or requests',async()=>{
  const distHeaders=readFileSync(new URL('../dist/_headers',import.meta.url),'utf8')
  assert.match(distHeaders,/Strict-Transport-Security:\s*max-age=31536000;\s*includeSubDomains/)
  assert.doesNotMatch(distHeaders,/noindex|X-Robots-Tag/i)
  const files=filesForApp()
  const server=staticServer(files)
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  const {port,address}=server.address()
  const host=address+':'+port
  const url='http://'+host
  try{
    assert.equal(address,'127.0.0.1')
    const home=await fetch(url)
    assert.equal(home.status,200)
    assert.match(home.headers.get('content-security-policy'),/frame-ancestors 'none'/)
    assert.match(await home.text(),/<title>Lunaskan — Pencatat Utang, Piutang &amp; Arus Kas Lokal<\/title>/)
    const demo=await fetch(url+'/?demo')
    assert.equal(demo.status,200)
    assert.equal(await demo.text(),files.get('/index.html').toString())
    for(const file of files.keys())assert.equal((await fetch(url+file,{method:'HEAD'})).status,200)
    for(const path of ['/package.json','/src/main.tsx','/unknown.buku','/_headers','/icons/../scripts/server.mjs','/?unexpected','/?demo=other']){
      assert.equal((await fetch(url+path)).status,404)
    }
    assert.equal((await fetch(url,{method:'POST'})).status,405)
    const wrongHost=await new Promise((resolve,reject)=>{
      get(url,{headers:{Host:'example.invalid'}},r=>{r.resume();resolve(r.statusCode)}).on('error',reject)
    })
    assert.equal(wrongHost,403)
  }finally{server.close();server.closeAllConnections()}
})
