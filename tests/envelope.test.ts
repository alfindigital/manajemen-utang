import { expect, test } from 'vitest'
import { createKey, seal, open, readHeader, keyFor } from '../src/storage/crypto'
import { newBook } from '../src/domain/model'
import { validateBook } from '../src/storage/schema'

test('satu buku terenkripsi dapat dibaca ulang, tanpa label terbuka dan tanpa menggunakan ulang IV', async () => {
  const original = newBook('business','Asia/Jakarta')
  const secret = crypto.randomUUID()
  const key = await createKey(secret,'local')
  const local = await seal(original,key)
  const again = await seal(original,key)
  expect(readHeader(again).iv).not.toBe(readHeader(local).iv)
  expect(()=>keyFor(secret,local,'backup')).toThrow('INVALID_BACKUP')
  expect(key.key.extractable).toBe(false)
  expect(()=>readHeader(local.slice(0,10))).toThrow('INVALID_BACKUP')
  const corrupt=local.slice()
  corrupt[corrupt.length-1]^=1
  await expect(open(corrupt,key)).rejects.toThrow('INVALID_BOOK')
  expect(new TextDecoder().decode(local)).not.toContain('business')
  expect(await open(local,await keyFor(secret,local,'local'))).toEqual(original)
},20000)
test('sandi salah atau data rusak tidak membuka buku, struktur asing ditolak', async () => {
  const local = await seal(newBook('personal','Asia/Jakarta'), await createKey(crypto.randomUUID(),'local'))
  const bad = await keyFor(crypto.randomUUID(), local, 'local')
  await expect(open(local,bad)).rejects.toThrow('INVALID_BOOK')
  expect(()=>validateBook({...newBook('personal','Asia/Jakarta'),extra:true})).toThrow()
  expect(()=>validateBook({...newBook('personal','Asia/Jakarta'),activeProfileId:'business'})).toThrow()
},20000)
