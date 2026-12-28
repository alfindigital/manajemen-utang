import {expect,test} from 'vitest'
import {allocate,saveAccount,assign,available,shareOf} from '../src/domain/accounts'
import {newBook,newProfile} from '../src/domain/model'
import {validateBook} from '../src/storage/schema'
const parts=[{profileId:'personal' as const,amount:1_000_000},{profileId:'business' as const,amount:2_000_000}]
test('K06 batas pembagian dan uang belum dialokasikan',()=>{
  expect(allocate(3_000_000,parts).unassigned).toBe(0)
  expect(allocate(3_100_000,parts).unassigned).toBe(100_000)
  expect(()=>allocate(2_999_999,parts)).toThrow('OVER_ALLOCATED')
  expect(()=>allocate(4_000_000,[parts[0],parts[0]])).toThrow()
  expect(()=>allocate(3_000_000,[{...parts[0],amount:-1}])).toThrow()
})
test('K06 saldo bank tidak tersalin ke profil kedua dan pembagian gagal tidak menimpa data',()=>{
  const book=newBook('personal','Asia/Jakarta')
  const a=saveAccount(book,{label:'Rekening',balance:3_000_000,shares:[parts[0]]})
  book.profiles.push(newProfile('business'))
  expect(available(book,'business')).toBe(0)
  assign(book,a.id,parts)
  expect(available(book,'business')).toBe(2_000_000)
  expect(()=>assign(book,a.id,[parts[0],{...parts[1],amount:2_000_001}])).toThrow('OVER_ALLOCATED')
  expect(shareOf(validateBook(book).accounts[0],'business')).toBe(2_000_000)
  expect(available(book,'personal')).toBe(1_000_000)
  const corrupt=structuredClone(book)
  corrupt.accounts[0].balance--
  expect(()=>validateBook(corrupt)).toThrow()
})
