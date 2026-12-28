import {type Book,active,newBook,type Impact} from '../src/domain/model'
import {saveAccount} from '../src/domain/accounts'
import {addDays} from '../src/domain/day'
import {saveSchedule} from '../src/domain/schedules'
import {saveAgreement} from '../src/domain/bills'
export const query={profileId:'business',today:'2027-01-11',horizon:7} as const
export function ready(book:Book){
  active(book).checks={accounts:'entered',income:'none',expenses:'entered',bills:'entered'}
}
export function base(balance:number){
  const book=newBook('business','Asia/Jakarta')
  saveAccount(book,{label:'A',balance,shares:[{profileId:'business',amount:balance}]})
  ready(book)
  return book
}
export function bill(book:Book,label:string,amount:number,offset:number,impact:Impact='normal',sourceId?:string){
  const dueOn=addDays(query.today,offset)
  saveAgreement(book,{party:label,label,direction:'payable',bills:[{amount,dueOn,impact,sourceId,openingPaid:0}]})
  return book.bills.at(-1)!
}
export function shop(){
  const book=base(3000000)
  for(const [label,amount] of [['Upah',600000],['Stok',400000]] as const)
    saveSchedule(book,{label,kind:'expense',amount,frequency:'once',startOn:'2027-01-12',impact:'normal'})
  bill(book,'Pemasok A',1500000,2)
  bill(book,'Pemasok B',900000,3)
  return book
}
