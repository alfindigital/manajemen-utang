import {expect,test} from 'vitest'
import {draftBook} from '../src/domain/draft'
import {uid} from '../src/domain/model'
import {settle} from '../src/domain/settlement'
import {shop,query} from './scenarios'

test('salinan yang ditolak tidak mengubah riwayat, bagian rekening atau rincian tagihan',()=>{
  const book=shop(),bill=book.bills[0]
  const move=settle(book,{amount:1,target:bill.id,accountId:book.accounts[0].id,happenedOn:query.today},query.today)
  bill.parts={principal:bill.amount}
  book.changes.push({operationId:uid(),kind:'settle',request:'{}',createdAt:book.updatedAt,profileId:book.activeProfileId,affectedIds:[move.id]})
  const original=structuredClone(book)
  const copy=draftBook(book)
  expect(copy).toEqual(original)
  copy.movements[0].amount=2
  copy.changes[0].affectedIds.length=0
  copy.bills[0].parts!.principal=0
  copy.parties[0].label='Nama di draf'
  copy.agreements[0].label='Perjanjian di draf'
  copy.accounts[0].shares[0].amount=0
  copy.profiles[0].checks.bills='pending'
  copy.revision.sequence++
  expect(book).toEqual(original)
})
