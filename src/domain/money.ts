import { ensure } from './errors'

export type Money = number
export function integer(value: number) {
  ensure(Number.isSafeInteger(value), 'INVALID_AMOUNT')
  return value
}
export function amount(value: number, allowZero = false): Money {
  ensure(integer(value) >= (allowZero ? 0 : 1), 'INVALID_AMOUNT')
  return value
}
export function parseRupiah(text: string): Money {
  const value = text.trim().replace(/^rp\s*/i, '')
  ensure(/^(?:\d+|\d{1,3}(?:\.\d{3})+)$/.test(value), 'INVALID_AMOUNT')
  return amount(Number(value.replaceAll('.', '')), true)
}
export const add = (a: number, b: number) => integer(integer(a) + integer(b))
export const sum = (values: number[]) => values.reduce(add, 0)
const idr = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 })
export const digits = (x: Money) => idr.format(integer(x))
export const rupiah = (x: Money) => (x < 0 ? '−' : '') + 'Rp' + digits(Math.abs(x))
