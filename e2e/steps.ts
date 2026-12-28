import {expect,type Page} from '@playwright/test'

export const button=(page:Page,name:string)=>page.getByRole('button',{name,exact:true})
export const field=(page:Page,name:string)=>page.getByLabel(name,{exact:true})
export const heading=(page:Page,name:string)=>page.getByRole('heading',{name,exact:true})
export async function start(page:Page,profile='Pribadi',pass=crypto.randomUUID() as string,url='/'){
  await page.goto(url)
  await button(page,'Mulai baru').click()
  await page.getByRole('radio',{name:new RegExp(profile)}).check()
  await button(page,'Lanjut').click()
  await field(page,'Sandi lokal').fill(pass)
  await field(page,'Ulangi sandi lokal').fill(pass)
  await button(page,'Buat buku').click()
  await expect(heading(page,'Saldo rekening')).toBeVisible()
  return pass
}
export async function unlock(page:Page,pass:string){
  await field(page,'Sandi lokal').fill(pass)
  await button(page,'Buka buku').click()
}

export async function localDay(page:Page,offset:number){
  return page.evaluate(n=>{
    const day=new Date()
    day.setDate(day.getDate()+n)
    return new Intl.DateTimeFormat('sv-SE',{year:'numeric',month:'2-digit',day:'2-digit'}).format(day)
  },offset)
}
export async function setupCash(page:Page,amount:number){
  await button(page,'Tambah rekening').click()
  await field(page,'Nama rekening').fill('Bank harian')
  await field(page,'Saldo saat ini').fill(String(amount))
  await button(page,'Simpan rekening').click()
  await expect(page.getByRole('status')).toContainText('Rekening tersimpan')
  await button(page,'Lanjut').click()
  await expect(heading(page,'Uang masuk')).toBeVisible()
  await button(page,'Tidak ada').click()
  await expect(heading(page,'Kebutuhan rutin')).toBeVisible()
  await button(page,'Tidak ada').click()
  await expect(heading(page,'Tagihan')).toBeVisible()
}
export async function addBill(page:Page,name:string,amount:number,offset:number,high=false){
  await button(page,'Tambah tagihan').click()
  await field(page,'Nama pihak').fill(name)
  await field(page,'Judul catatan').fill('Cicilan barang')
  await field(page,'Jatuh tempo').fill(await localDay(page,offset))
  await field(page,'Total tagihan resmi').fill(String(amount))
  if(high){
    await page.getByRole('combobox',{name:'Dampak keterlambatan'}).selectOption('high')
    await field(page,'Alasan dampak (opsional)').fill('Kiriman tertahan')
  }
  await button(page,'Tinjau tagihan').click()
  await button(page,'Simpan utang').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('button',{name:new RegExp(name)})).toBeVisible()
}
