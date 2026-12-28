import { ensure } from './errors'

export type Day = string
export const zones = ['Asia/Jakarta','Asia/Makassar','Asia/Jayapura'] as const
export type Zone = (typeof zones)[number]
export function validDay(day: string) {
  if (!/^[1-9]\d{3}-\d\d-\d\d$/.test(day)) return false
  const date = new Date(day + 'T00:00:00Z')
  return !isNaN(+date) && date.toISOString().slice(0, 10) === day
}
export function calendar(day: Day) {
  ensure(validDay(day), 'INVALID_DATE')
  return new Date(day + 'T00:00:00Z')
}
function iso(d: Date): Day {
  const s = d.toISOString().slice(0, 10)
  ensure(validDay(s), 'INVALID_DATE')
  return s
}
export function addDays(day: Day, n: number): Day {
  const d = calendar(day)
  d.setUTCDate(d.getUTCDate() + n)
  return iso(d)
}
export function monthDay(day: Day, offset: number, anchor?: number): Day {
  const d = calendar(day)
  const preferred=anchor??d.getUTCDate()
  ensure(Number.isInteger(preferred)&&preferred>=1&&preferred<=31,'INVALID_DATE')
  const last = new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+offset+1,0))
  last.setUTCDate(Math.min(last.getUTCDate(),preferred))
  return iso(last)
}
export function dayIn(zone: Zone, now = new Date()): Day {
  const parts = new Intl.DateTimeFormat('sv-SE',{timeZone: zone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now)
  return ['year','month','day'].map(k=>parts.find(p=>p.type===k)?.value).join('-')
}
const shortDay = new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'short',timeZone:'UTC'})
const longDay = new Intl.DateTimeFormat('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'})

export function formatDay(day: Day, full = false) {
  return (full ? longDay : shortDay).format(calendar(day))
}
