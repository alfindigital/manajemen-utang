import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {transform} from 'esbuild'
import type {Plugin} from 'vite'

const policy=[
  "default-src 'none'","script-src 'self'","style-src 'self'","img-src 'self'",
  "font-src 'self'","connect-src 'self'","manifest-src 'self'","worker-src 'self'",
  "base-uri 'none'","object-src 'none'","form-action 'none'","frame-src 'none'",
].join('; ')
export const headers={
  'Content-Security-Policy':policy+"; frame-ancestors 'none'",
  'Strict-Transport-Security':'max-age=31536000; includeSubDomains',
  'Referrer-Policy':'no-referrer',
  'X-Content-Type-Options':'nosniff',
  'X-Frame-Options':'DENY',
  'Permissions-Policy':'camera=(), microphone=(), geolocation=(), payment=()',
}
export function offline():Plugin{
  return {
    name:'offline-static-shell',apply:'build',enforce:'post',
    transformIndexHtml(html){
      return html.replace('<head>',`<head>\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`)
    },
    async writeBundle(output,bundle){
      const dir=output.dir!
      const assets=Object.keys(bundle).filter(f=>/^assets\/[\w.-]+\.(?:js|css|woff2)$/.test(f)).sort()
      if(!assets.some(x=>x.endsWith('.js'))||!assets.some(x=>x.endsWith('.css')))throw Error('Incomplete asset list')
      const paths=['index.html','manifest.webmanifest','icons/mark.svg','icons/icon-180.png','icons/icon-192.png','icons/icon-512.png',...assets]
      const files=paths.map(path=>({
        url:'/'+path,integrity:'sha256-'+createHash('sha256').update(readFileSync(resolve(dir,path))).digest('base64'),
      }))
      const source=readFileSync('src/offline/worker.ts','utf8')
      const digest=createHash('sha256').update(source).update(JSON.stringify(files)).digest('hex').slice(0,16)
      const result=await transform(source,{loader:'ts',target:'es2022',format:'iife',minify:true,
        define:{STATIC_FILES:JSON.stringify(files),STATIC_VERSION:JSON.stringify(digest)}})
      writeFileSync(resolve(dir,'sw.js'),result.code)
      writeFileSync(resolve(dir,'_headers'),'/*\n'+Object.entries(headers).map(([k,v])=>'  '+k+': '+v).join('\n')+'\n')
    },
  }
}
