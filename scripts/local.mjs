import {execFile} from 'node:child_process'
import {filesForApp,staticServer} from './server.mjs'

const host='127.0.0.1',port=4185
const url=`http://${host}:${port}/`
function ready(){
  process.stdout.write('BERES · Buka '+url+' di peramban utama.\n')
  if(process.platform==='win32'&&process.argv.includes('--open')){
    execFile('explorer.exe',[url],{windowsHide:true},()=>{})
  }
}
function failed(message){
  process.exitCode=1
  process.stderr.write('GAGAL · '+message+'\n')
}
try{
  const files=filesForApp()
  const server=staticServer(files)
  server.on('error',async error=>{
    if(error.code==='EADDRINUSE'){
      try{
        const r=await fetch(url+'sw.js',{redirect:'error',signal:AbortSignal.timeout(1500)})
        const expected=files.get('/sw.js')
        if(r.ok&&Number(r.headers.get('content-length'))===expected.length&&expected.equals(Buffer.from(await r.arrayBuffer()))){
          ready()
          return
        }
      }catch{/* Never open an unverified local process. */}
      failed('Alamat lokal sedang dipakai aplikasi lain atau versi sebelumnya. Tutup jendela peluncur lama lalu coba lagi.')
    }else failed('Layanan lokal tidak bisa dimulai. Periksa izin jaringan lokal.')
  })
  server.listen(port,host,ready)
}catch{failed('Berkas aplikasi belum lengkap. Jalankan npm run build atau gunakan salinan paket lengkap.')}
