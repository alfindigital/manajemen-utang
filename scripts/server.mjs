import {createServer} from 'node:http'
import {readFileSync,readdirSync} from 'node:fs'
import {extname} from 'node:path'

const dist=new URL('../dist/',import.meta.url)
const types={
  '.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8',
  '.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2',
}

export function filesForApp(){
  const files=new Map()
  const assets=readdirSync(new URL('assets/',dist)).filter(name=>/^[\w.-]+-[\w-]{8}\.(js|css|woff2)$/.test(name))
  for(const path of ['index.html','sw.js','manifest.webmanifest','icons/mark.svg','icons/icon-180.png',
    'icons/icon-192.png','icons/icon-512.png',...assets.map(name=>'assets/'+name)]){
    files.set('/'+path,readFileSync(new URL(path,dist)))
  }
  const page=files.get('/index.html').toString()
  for(const [,path] of page.matchAll(/(?:src|href)="(\/[^"]+)"/g)){
    if(!files.has(path))throw Error('Aset wajib tidak tersedia.')
  }
  return files
}
export function staticServer(files){
  const headers={}
  for(const line of readFileSync(new URL('_headers',dist),'utf8').split('\n')){
    const i=line.indexOf(':')
    if(i>0)headers[line.slice(0,i).trim()]=line.slice(i+1).trim()
  }
  if(!headers['Content-Security-Policy'])throw Error('Kebijakan keamanan tidak tersedia.')
  return createServer((req,res)=>{
    if(req.headers.host!=='127.0.0.1:'+req.socket.localPort){res.writeHead(403).end();return}
    if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405,{Allow:'GET, HEAD'}).end();return}
    const path=req.url==='/'||req.url==='/?demo'?'/index.html':req.url
    const bytes=files.get(path)
    if(!bytes){res.writeHead(404).end();return}
    res.writeHead(200,{...headers,'Content-Type':types[extname(path)],'Content-Length':bytes.length,
      'Cache-Control':'no-store','Cross-Origin-Resource-Policy':'same-origin'})
    res.end(req.method==='HEAD'?undefined:bytes)
  })
}
