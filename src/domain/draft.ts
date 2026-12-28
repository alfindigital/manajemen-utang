import type {Book} from './model'

// Copy large histories once, without serializing each entry. No mutable value
// in the draft may point back to the open book, even on an aborted write.
export function draftBook(book:Book):Book {
  const {movements,changes,parties,agreements,bills,...other}=book
  return {
    ...structuredClone(other),
    movements:movements.map(m=>({...m})),
    changes:changes.map(c=>({...c,affectedIds:[...c.affectedIds]})),
    parties:parties.map(p=>({...p})),
    agreements:agreements.map(a=>({...a})),
    bills:bills.map(b=>b.parts?{...b,parts:{...b.parts}}:{...b}),
  }
}
