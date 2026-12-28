import {expect,test,type Page} from '@playwright/test'
import {button,field,heading,unlock} from './steps'
import {inject} from './harness'

declare const fixture:{seed:(secret:string,monthly:boolean)=>Promise<void>}
async function scheduled(page:Page,monthly=false){
  await inject(page,`
    import {base,query} from './tests/scenarios'
    import {saveAgreement} from './src/domain/bills'
    import {saveSchedule} from './src/domain/schedules'
    import {createKey,seal} from './src/storage/crypto'
    import {writeActive} from './src/storage/books'
    export async function seed(secret,monthly){
      const book=base(500000)
      saveAgreement(book,{direction:'receivable',party:'Warung',label:'Belanja',
        bills:[{amount:800000,openingPaid:0,dueOn:query.today,impact:'normal'}]})
      const once={frequency:'once',startOn:query.today,impact:'normal'}
      saveSchedule(book,{...once,kind:'expense',label:'Biaya pengiriman',amount:50000})
      saveSchedule(book,{...once,kind:'income',label:'Gaji',amount:400000})
      saveSchedule(book,{...once,kind:'promise',label:'Janji pembeli',amount:800000,billId:book.bills[0].id})
      if(monthly)saveSchedule(book,{...once,kind:'expense',label:'Listrik',amount:200000,
        frequency:'monthly',startOn:'2027-01-31'})
      await writeActive(null,await seal(book,await createKey(secret,'local')))
    }
  `)
  const pass=crypto.randomUUID()
  await page.evaluate(({pass,monthly})=>fixture.seed(pass,monthly),{pass,monthly})
  await page.goto('/')
  await unlock(page,pass)
  return pass
}

test('Jadwal yang dibayar penuh menutup formulir dan mencatat tiap jenis sekali',async({page})=>{
  test.setTimeout(150000)
  const errors:string[]=[]
  page.on('pageerror',e=>errors.push(e.name))
  await page.clock.setFixedTime(new Date('2027-01-11T08:00:00+07:00'))
  const pass=await scheduled(page)
  for(const [label,out,cash] of [
    ['Biaya pengiriman',true,'Rp450.000'],['Gaji',false,'Rp850.000'],['Janji pembeli',false,'Rp1.650.000'],
  ] as const){
    await button(page,'Jadwal').click()
    const row=page.getByRole('button',{name:new RegExp(label)})
    await row.click()
    await button(page,out?'Catat pembayaran':'Catat uang masuk').click()
    await button(page,'Tinjau transaksi').click()
    await button(page,'Konfirmasi pencatatan').click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    expect(errors).toEqual([])
    await expect(page.getByRole('status')).toContainText(out?'Pembayaran tercatat':'Uang masuk tercatat')
    await expect(row).toHaveCount(0)
    await page.reload()
    await unlock(page,pass)
    await expect(heading(page,'Ringkasan')).toBeVisible()
    await expect(page.locator('.cash-meta')).toContainText(cash)
  }
  await expect(page.locator('.overall')).not.toContainText('Rp800.000')
  await button(page,'Jadwal').click()
  await expect(page.getByText(/Belum ada jadwal/)).toBeVisible()
  expect(errors).toEqual([])
})

test('Pencocokan janji mengenali pembayaran dari piutang yang sama',async({page})=>{
  await page.clock.setFixedTime(new Date('2027-01-11T08:00:00+07:00'))
  await scheduled(page)
  await button(page,'Jadwal').click()
  await page.getByRole('button',{name:/Janji pembeli/}).click()
  await button(page,'Catat uang masuk').click()
  await field(page,'Nominal diterima').fill('300000')
  await button(page,'Tinjau transaksi').click()
  await button(page,'Konfirmasi pencatatan').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await button(page,'Rekening').click()
  await button(page,'Tautkan bukti').click()
  const picker=page.getByRole('combobox',{name:'Tagihan atau jadwal'})
  const promise=await picker.getByRole('option',{name:/Janji pembeli/}).getAttribute('value')
  await picker.selectOption(promise!)
  await field(page,'Nilai bukti').fill('300000')
  const repeat=page.getByRole('checkbox',{name:/Sudah ada 1 transaksi serupa/})
  await expect(repeat).toBeVisible()
  await repeat.check()
  await field(page,'Kode bukti').fill('Kedua')
  await expect(repeat).not.toBeChecked()
  await field(page,'Alasan pencocokan').fill('Periksa bukti')
  await button(page,'Tinjau pencocokan').click()
  await expect(heading(page,'Periksa pencocokan')).toHaveCount(0)
  await repeat.check()
  await button(page,'Tinjau pencocokan').click()
  await expect(page.getByRole('dialog')).toContainText('Sisa Belanja')
  await expect(page.getByRole('dialog')).toContainText('Rp200.000')
  await button(page,'Tutup').click()
  await button(page,'Buang perubahan').click()
  await button(page,'Ringkasan').click()
  await expect(page.locator('.overall')).toContainText('Rp500.000')
  await expect(page.locator('.cash-meta')).toContainText('Rp800.000')
})

test('Pratinjau Februari dan daftar sesudahnya memakai akhir bulan',async({page})=>{
  await page.clock.setFixedTime(new Date('2027-02-28T08:00:00+07:00'))
  const pass=await scheduled(page,true)
  await button(page,'Jadwal').click()
  await page.getByRole('button',{name:/Listrik.*28 Feb/}).click()
  await button(page,'Ubah mulai tanggal ini').click()
  await field(page,'Nominal').fill('250000')
  await expect(page.getByRole('dialog')).toContainText(/Berikutnya 31 Mar.*30 Apr/)
  await field(page,'Alasan perubahan').fill('Harga baru')
  await button(page,'Simpan jadwal').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.reload()
  await unlock(page,pass)
  await button(page,'Jadwal').click()
  await button(page,'Lihat 90 hari berikutnya').click()
  await expect(page.getByRole('button',{name:/Listrik.*31 Mar/})).toContainText('Rp250.000')
  await expect(page.getByRole('button',{name:/Listrik.*30 Apr/})).toContainText('Rp250.000')
})

test('Ubah pembayaran awal, balik transaksi dan batalkan tanpa menghapus riwayat',async({page})=>{
  test.setTimeout(150000)
  await page.clock.setFixedTime(new Date('2027-01-11T08:00:00+07:00'))
  const pass=await scheduled(page)
  await button(page,'Catatan').click()
  await button(page,'Piutang').click()
  const bill=page.getByRole('button',{name:/Warung.*Belanja/})
  const closed=()=>expect(page.getByRole('dialog')).toHaveCount(0)
  for(const value of [300000,0]){
    await bill.click()
    await button(page,'Ubah tagihan').click()
    await field(page,'Sudah terbayar saat mulai (opsional)').fill(String(value))
    await field(page,'Alasan perubahan').fill('Periksa angka awal')
    await button(page,'Tinjau tagihan').click()
    await expect(page.getByRole('dialog')).toContainText(value?'Rp500.000':'Rp800.000')
    await button(page,'Simpan perubahan').click()
    await closed()
    await expect(bill).toContainText(value?'Rp500.000':'Rp800.000')
  }
  await bill.click()
  await button(page,'Catat uang masuk').click()
  await field(page,'Nominal diterima').fill('200000')
  await button(page,'Tinjau transaksi').click()
  await button(page,'Konfirmasi pencatatan').click()
  await closed()
  await bill.click()
  await expect(page.getByText('Batalkan tagihan',{exact:true})).toHaveCount(0)
  await button(page,'Riwayat').click()
  await button(page,'Koreksi').click()
  await page.getByRole('checkbox',{name:'Batalkan pencatatan'}).check()
  await field(page,'Alasan koreksi').fill('Salah catat')
  await button(page,'Tinjau koreksi').click()
  await button(page,'Konfirmasi koreksi').click()
  await closed()
  await bill.click()
  await page.getByText('Batalkan tagihan',{exact:true}).click()
  await field(page,'Alasan pembatalan').fill('Sudah dibatalkan')
  await button(page,'Konfirmasi pembatalan').click()
  await closed()
  await page.reload()
  await unlock(page,pass)
  await expect(page.locator('.cash-meta')).toContainText('Rp500.000')
  await button(page,'Rekening').click()
  await button(page,'Riwayat').click()
  await expect(page.getByRole('dialog')).toContainText('Sudah dikoreksi')
  await expect(page.getByRole('dialog')).toContainText('Pembalikan')
})
