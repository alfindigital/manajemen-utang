import {readFileSync,writeFileSync} from 'node:fs'

const {packages}=JSON.parse(readFileSync('package-lock.json','utf8'))
const notices=new Map()
for(const [path,pkg] of Object.entries(packages)){
  if(!path||pkg.dev)continue
  const name=path.replace(/^node_modules\//,'')
  if(!/^(?:@[a-z0-9_-]+\/)?[a-z0-9_-]+$/i.test(name))throw Error('Periksa dependensi baru')
  const license=readFileSync(path+'/LICENSE','utf8').replaceAll('\r','').trim().split('\n').map(s=>s.trimEnd()).join('\n')
  const names=notices.get(license)??[]
  names.push(`[${name} ${pkg.version}](https://www.npmjs.com/package/${name}/v/${pkg.version}) · ${pkg.license}`)
  notices.set(license,names)
}
const lines=[
  '# Pemberitahuan pihak ketiga','',
  'Daftar ini mencakup paket produksi sesuai berkas pengunci, termasuk dependensi tidak langsung.',
  'Hak cipta dan izin setiap paket mengikuti teks aslinya di bawah.','',
  'Aplikasi menggunakan ikon Lucide. Lisensi Lucide mencantumkan bagian yang berasal dari Feather.',
  'Tampilan awal, ilustrasi dompet dan tanda aplikasi dibuat khusus untuk proyek ini.','',
  'Alat kompilasi dan pengujian hanya digunakan saat pengembangan.',
  'Versi dan lisensi paket tersebut tercatat di [berkas pengunci](package-lock.json).','',
  'Lisensi kode aplikasi sendiri belum ditetapkan.','',
]
for(const [text,labels] of notices){
  lines.push('## '+labels.map(label=>label.slice(1,label.indexOf(' '))).join(', '),'',
    ...labels.map(label=>'- '+label),'','```text',text,'```','')
}
const output=lines.join('\n')
const file='THIRD_PARTY_NOTICES.md'
if(process.argv.includes('--check')){
  if(readFileSync(file,'utf8').replaceAll('\r','')!==output)throw Error('Perbarui pemberitahuan pihak ketiga')
}else writeFileSync(file,output)
