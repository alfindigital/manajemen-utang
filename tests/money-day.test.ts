import { expect, test } from 'vitest'
import { parseRupiah, add, rupiah } from '../src/domain/money'
import { monthDay, addDays, dayIn, validDay } from '../src/domain/day'

test('nilai rupiah bulat dan tanggal akhir bulan kembali ke hari acuan', () => {
  expect(parseRupiah('1.500.000')).toBe(1500000)
  expect(rupiah(1500000)).toBe('Rp1.500.000')
  expect(monthDay('2027-01-31',1)).toBe('2027-02-28')
  expect(monthDay('2027-01-31',2)).toBe('2027-03-31')
  expect(addDays('2027-01-11',29)).toBe('2027-02-09')
  expect(dayIn('Asia/Jakarta',new Date('2027-01-10T17:00:00Z'))).toBe('2027-01-11')
})
test('angka rancu, hasil tak aman dan tanggal mustahil ditolak', () => {
  expect(()=>parseRupiah('1,5')).toThrow('INVALID_AMOUNT')
  expect(()=>parseRupiah('1.5')).toThrow('INVALID_AMOUNT')
  expect(()=>add(Number.MAX_SAFE_INTEGER,1)).toThrow('INVALID_AMOUNT')
  expect(validDay('2027-02-29')).toBe(false)
})
