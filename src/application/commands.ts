import {active,type Book,type Period,type ProfileId,type Step} from '../domain/model'
import {saveProfile,switchProfile,confirmStep} from './profiles'
import {assign,saveAccount,type NewAccount} from '../domain/accounts'
import type {Share} from '../domain/model'
import {saveAgreement,reviseBill,type AgreementInput,type BillInput} from '../domain/bills'
import {saveSchedule,reviseOccurrence,reviseSeries,type ScheduleInput,occurrenceKey} from '../domain/schedules'
import {settle,recordCash,type PaymentInput,type CashInput} from '../domain/settlement'
import {dayIn} from '../domain/day'
import {correctMovement,type CorrectionInput} from '../domain/corrections'
import {observe,reconcile,matchEvidence,type MatchInput,type ReconcileInput} from '../domain/reconciliation'
import {receiveTransfer,reverseTransfer,sendTransfer,type TransferInput} from '../domain/transfers'
import {saveOrder,type OrderInput} from '../domain/priority'

export type Command=
  | {kind:'horizon',days:Period}
  | {kind:'saveProfile'|'switchProfile',id:ProfileId}
  | {kind:'confirmStep',step:Step,entered:boolean}
  | {kind:'saveAccount',account:NewAccount}
  | {kind:'allocate',id:string,shares:Share[]}
  | {kind:'saveAgreement',input:AgreementInput}
  | {kind:'reviseBill',id:string,bill:BillInput,reason:string,cancel?:boolean}
  | {kind:'saveSchedule',input:ScheduleInput}
  | {kind:'settle',input:PaymentInput}
  | {kind:'recordCash',input:CashInput}
  | {kind:'correctMovement',input:CorrectionInput}
  | {kind:'observe',accountId:string,balance:number}
  | {kind:'reconcile',input:ReconcileInput}
  | {kind:'match',input:MatchInput}
  | {kind:'sendTransfer',input:TransferInput}
  | {kind:'receiveTransfer',id:string,day:string}
  | {kind:'reverseTransfer',id:string,reason:string}
  | {kind:'saveOrder',input:OrderInput}
  | {kind:'reviseOccurrence',id:string,dueOn:string,value:number|null,reason:string}
  | {kind:'reviseSeries',id:string,dueOn:string,input:ScheduleInput,reason:string}

export type Effects={affectedIds:string[],before?:string,reason?:string}
export function applyCommand(book:Book,command:Command):Effects{
  switch(command.kind){
    case 'saveOrder':
      saveOrder(book,command.input,dayIn(book.timeZone))
      return {affectedIds:command.input.orderedKeys}
    case 'sendTransfer':{
      const t=sendTransfer(book,command.input,dayIn(book.timeZone))
      return {affectedIds:[t.id,t.fromId,t.toId]}
    }
    case 'receiveTransfer':{
      const m=receiveTransfer(book,command.id,command.day,dayIn(book.timeZone))
      return {affectedIds:[command.id,m.id,m.accountId]}
    }
    case 'reverseTransfer':{
      const t=reverseTransfer(book,command.id,command.reason,dayIn(book.timeZone))
      return {affectedIds:[t.id,t.fromId,t.toId],reason:command.reason}
    }
    case 'observe':{
      const o=observe(book,command.accountId,command.balance)
      return {affectedIds:[command.accountId,...(o?[o.id]:[])]}
    }
    case 'reconcile':{
      const before=JSON.stringify(book.accounts.find(a=>a.id===book.observations.find(o=>o.id===command.input.observationId)?.accountId))
      const o=reconcile(book,command.input,dayIn(book.timeZone))
      return {affectedIds:[o.id,o.accountId,...(command.input.link?[command.input.link.target]:[])],reason:o.reason,before}
    }
    case 'match':{
      const match=matchEvidence(book,command.input,dayIn(book.timeZone))
      return {affectedIds:[match.id,match.accountId,match.target],reason:match.reason}
    }
    case 'correctMovement':{
      const {undo,replacement}=correctMovement(book,command.input,dayIn(book.timeZone))
      return {affectedIds:[command.input.id,undo.id,...(replacement?[replacement.id]:[]),...(undo.target?[undo.target]:[])],reason:command.input.reason}
    }
    case 'settle':
    case 'recordCash':{
      const today=dayIn(book.timeZone)
      const m=command.kind==='settle'?settle(book,command.input,today):recordCash(book,command.input,today)
      return {affectedIds:[m.id,m.accountId,...(m.target?[m.target]:[])]}
    }
    case 'saveSchedule':
      return {affectedIds:[saveSchedule(book,command.input).id]}
    case 'reviseOccurrence':
      reviseOccurrence(book,command.id,command.dueOn,command.value,command.reason)
      return {affectedIds:[occurrenceKey(command.id,command.dueOn)],reason:command.reason}
    case 'reviseSeries':{
      const changed=reviseSeries(book,command.id,command.dueOn,command.input,command.reason)
      return {affectedIds:[command.id,changed.id],reason:command.reason}
    }
    case 'saveAgreement':{
      const a=saveAgreement(book,command.input)
      return {affectedIds:[a.id,...book.bills.filter(b=>b.agreementId===a.id).map(b=>b.id)]}
    }
    case 'reviseBill':{
      const before=reviseBill(book,command.id,command.bill,command.reason,command.cancel)
      return {affectedIds:[before.id],before:JSON.stringify(before),reason:command.reason}
    }
    case 'saveAccount':{
      const a=saveAccount(book,command.account)
      return {affectedIds:[a.id]}
    }
    case 'allocate':{
      const before=JSON.stringify(book.accounts.find(a=>a.id===command.id)?.shares)
      const a=assign(book,command.id,command.shares)
      return {affectedIds:[a.id],before}
    }
    case 'saveProfile':
    case 'switchProfile':
      if(command.kind==='saveProfile')saveProfile(book,command.id)
      else switchProfile(book,command.id)
      return {affectedIds:[command.id]}
    case 'confirmStep':
      confirmStep(book,command.step,command.entered)
      return {affectedIds:[book.activeProfileId]}
    case 'horizon':{
      active(book).horizon=command.days
      return {affectedIds:[book.activeProfileId]}
    }
  }
  throw new Error('Unknown command')
}
