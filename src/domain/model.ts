import { z } from 'zod'
import { type Zone, zones, validDay } from './day'
import { ensure } from './errors'

export const id = z.uuid()
export const instant = z.iso.datetime()
export const day = z.string().refine(validDay)
export const money = z.int().nonnegative()
export const positive = z.int().positive()
export const label = z.string().trim().min(1).max(100)
export const note = z.string().max(500)
export const profileId = z.enum(['personal','business'])
export type ProfileId = z.infer<typeof profileId>
export const profileName = {personal:'Pribadi',business:'Usaha'}
export const step = z.enum(['accounts','income','expenses','bills'])
export type Step = z.infer<typeof step>
const check = z.enum(['pending','entered','none'])
export const period = z.union([z.literal(7),z.literal(30),z.literal(90)])
export type Period = z.infer<typeof period>
const profileSchema = z.strictObject({
  id: profileId, checks:z.record(step,check), horizon:period,
})
export type Profile = z.infer<typeof profileSchema>
export const revisionSchema = z.strictObject({epoch:id,sequence:money})
export type Revision = z.infer<typeof revisionSchema>
export const changeSchema=z.strictObject({
  operationId:id,profileId,kind:label,affectedIds:z.array(z.string().max(120)),
  request:z.string().min(1),createdAt:instant,reason:note.optional(),before:z.string().optional(),
})
export type Change=z.infer<typeof changeSchema>
const shareSchema=z.strictObject({profileId,amount:money})
export type Share=z.infer<typeof shareSchema>
export const accountSchema=z.strictObject({
  id,label,balance:money,verifiedAt:instant,stateVersion:money,shares:z.array(shareSchema).min(1).max(2),
})
export type Account=z.infer<typeof accountSchema>
const observationSchema=z.strictObject({
  id,accountId:id,observedBalance:money,previousBalance:money,observedAt:instant,
  delta:z.int(),accountVersionAtOpen:money,state:z.enum(['pending','resolved','withdrawn']),
  reason:note.optional(),closedAt:instant.optional(),adjustment:z.int().optional(),
})
export type Observation=z.infer<typeof observationSchema>
const matchSchema=z.strictObject({
  id,profileId,accountId:id,observationId:id.optional(),target:z.string().min(1).max(60),
  kind:z.enum(['opening','recorded','newly_found','transfer']),amount:positive,evidenceId:label,reason:note,
  happenedOn:day,movementId:id.optional(),
})
export type Match=z.infer<typeof matchSchema>
const direction=z.enum(['payable','receivable'])
export type Direction=z.infer<typeof direction>
const partySchema=z.strictObject({id,profileId,label})
const agreementSchema=z.strictObject({id,profileId,label,direction,partyId:id})
const partsSchema=z.strictObject({principal:money.optional(),interest:money.optional(),fees:money.optional()})
export type Parts=z.infer<typeof partsSchema>
export const impact=z.enum(['normal','high','unknown'])
export type Impact=z.infer<typeof impact>
const terms={amount:positive,impact,impactNote:note.optional(),sourceId:id.optional()}
const billSchema=z.strictObject({
  id,profileId,agreementId:id,number:positive,...terms,dueOn:day,openingPaid:money,
  parts:partsSchema.optional(),state:z.enum(['active','cancelled']),
})
export type Bill=z.infer<typeof billSchema>
const movementSchema=z.strictObject({
  reminder:z.string().max(60).optional(),
  reason:note.optional(),replacesId:id.optional(),transferId:id.optional(),
  id,profileId,accountId:id,kind:z.enum(['in','out']),amount:positive,happenedOn:day,label,
  target:z.string().min(1).max(60).optional(),agreementId:id.optional(),reversesId:id.optional(),
  balanceEffect:z.enum(['direct','covered']),
})
export type Movement=z.infer<typeof movementSchema>
const transferSchema=z.strictObject({id,profileId,fromId:id,toId:id,amount:positive,sentOn:day,receivedOn:day.optional(),
  state:z.enum(['in_transit','received','reversed'])})
export type Transfer=z.infer<typeof transferSchema>
const scheduleSchema=z.strictObject({
  id,profileId,label,kind:z.enum(['expense','income','promise']),...terms,startOn:day,endOn:day.optional(),
  frequency:z.enum(['once','monthly','weekly']),billId:id.optional(),stoppedFrom:day.optional(),
  anchorDay:z.number().int().min(1).max(31).optional(),
})
export type Schedule=z.infer<typeof scheduleSchema>
export const basisSchema=z.tuple([day,z.array(z.tuple([z.string().min(1).max(60),day,positive,id.nullable(),impact,note.nullable()]))])
const orderSchema=z.strictObject({profileId,horizon:period,basis:z.string().min(1),
  orderedKeys:z.array(z.string().min(1).max(60)).min(1),savedAt:instant})
export type Order=z.infer<typeof orderSchema>
const exceptionSchema=z.strictObject({scheduleId:id,dueOn:day,amountOverride:positive.nullable()})
export const bookSchema = z.strictObject({
  schemaVersion:z.literal(1), bookId:id, revision:revisionSchema,
  timeZone:z.enum(zones), activeProfileId:profileId, createdAt:instant, updatedAt:instant,
  profiles:z.array(profileSchema).min(1).max(2),changes:z.array(changeSchema),accounts:z.array(accountSchema),
  parties:z.array(partySchema),agreements:z.array(agreementSchema),bills:z.array(billSchema),movements:z.array(movementSchema),
  schedules:z.array(scheduleSchema),exceptions:z.array(exceptionSchema),
  observations:z.array(observationSchema),matches:z.array(matchSchema),
  transfers:z.array(transferSchema),
  orders:z.array(orderSchema).max(6),
})
export type Book = z.infer<typeof bookSchema>
export function newProfile(kind:ProfileId):Profile {
  return {id:kind,checks:{accounts:'pending',income:'pending',expenses:'pending',bills:'pending'},horizon:30}
}
export function uid() {return crypto.randomUUID()}
export function newBook(kind:ProfileId, zone:Zone):Book {
  const at=new Date().toISOString()
  return {
    schemaVersion:1,bookId:uid(),revision:{epoch:uid(),sequence:0},
    createdAt:at,updatedAt:at,profiles:[newProfile(kind)],activeProfileId:kind,timeZone:zone,changes:[],accounts:[],
    parties:[],agreements:[],bills:[],movements:[],
    schedules:[],exceptions:[],
    observations:[],matches:[],
    transfers:[],
    orders:[],
  }
}
export function findById<T extends {id:string}>(items:T[],key:string) {
  const value=items.find(v=>v.id===key)
  ensure(value, 'PROFILE_MISMATCH')
  return value
}
export const active = (book:Book) => findById(book.profiles,book.activeProfileId)
export const sameVersion = (a:Revision,b:Revision) => a.epoch===b.epoch && a.sequence===b.sequence
