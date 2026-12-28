import {expect,test} from 'vitest'
import {base,bill,query} from './scenarios'
import {saveAccount} from '../src/domain/accounts'
import {compare} from '../src/domain/priority'

type Expense={amount:number,from:'A'|'B'|'either'}

// Enumerate every possible split between the two real accounts. Of all feasible
// splits, use the one that covers the first need most, then the second, then the last.
function reference(a:number,b:number,needs:Expense[]){
  let best=[0,0,0]
  function visit(leftA:number,leftB:number,paid:number[]){
    const need=needs[paid.length]
    if(!need){
      const first=paid.findIndex((n,i)=>n!==best[i])
      if(first!==-1&&paid[first]>best[first])best=paid
      return
    }
    const limitA=need.from==='B'?0:leftA
    const limitB=need.from==='A'?0:leftB
    for(let x=0;x<=limitA&&x<=need.amount;x++){
      for(let y=0;y<=limitB&&x+y<=need.amount;y++){
        visit(leftA-x,leftB-y,[...paid,x+y])
      }
    }
  }
  visit(a,b,[])
  return best
}

test('K05 K08 bandingkan semua 11.664 kombinasi sumber dengan pembagian nyata', {timeout:60000},()=>{
  const book=base(0)
  const accounts={A:book.accounts[0],B:saveAccount(book,{label:'B',balance:0,shares:[{profileId:'business',amount:0}]})}
  const bills=[1,2,3].map(day=>bill(book,'Tagihan '+day,1,day))
  const options:Expense[]=[]
  for(const from of ['A','B','either'] as const)for(const amount of [1,2,3])options.push({amount,from})
  let count=0
  for(let a=0;a<=3;a++)for(let b=0;b<=3;b++){
    accounts.A.balance=accounts.A.shares[0].amount=a
    accounts.B.balance=accounts.B.shares[0].amount=b
    for(const x of options)for(const y of options)for(const z of options){
      const needs=[x,y,z]
      needs.forEach(({from,amount},i)=>{
        bills[i].amount=amount
        bills[i].sourceId=from==='either'?undefined:accounts[from].id
      })
      const expected=reference(a,b,needs)
      const observed=compare(book,query).dated!.items.map(row=>row.cover)
      if(expected.length!==observed.length||expected.some((v,i)=>observed[i]!==v)){
        expect(observed,JSON.stringify({a,b,needs})).toEqual(expected)
      }
      count++
    }
  }
  expect(count).toBe(11664)
  expect(book.movements).toHaveLength(0)
})
