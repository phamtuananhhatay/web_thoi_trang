import type { OrderQuery } from '../types/order'
import { orderStatusLabels } from './order-display'
function integer(value: string | null, fallback: number, min: number, max: number) {
  const n = Number(value)
  return value && /^\d+$/.test(value) && Number.isSafeInteger(n) && n >= min && n <= max ? n : fallback
}
export function orderInstant(value: string | null) {
  if (!value || !/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,9})?)?(?:Z|[+-](?:0\d|1[0-8]):[0-5]\d)$/i.test(value)) return undefined
  const [year, month, day] = value.slice(0, 10).split('-').map(Number)
  const calendar = new Date(0)
  calendar.setUTCFullYear(year, month - 1, day)
  if (calendar.getUTCFullYear() !== year || calendar.getUTCMonth() !== month - 1 || calendar.getUTCDate() !== day) return undefined
  return Number.isNaN(Date.parse(value)) ? undefined : new Date(value).toISOString()
}
export function parseOrderQuery(params: URLSearchParams): OrderQuery {
  const status = params.get('status')
  let from = orderInstant(params.get('from')), to = orderInstant(params.get('to'))
  if (from && to && from >= to) { from = undefined; to = undefined }
  return { status: status && Object.hasOwn(orderStatusLabels, status) ? status as OrderQuery['status'] : undefined,
    from, to, receiverPhone: params.get('receiverPhone')?.trim() || undefined, orderCode: params.get('orderCode')?.trim() || undefined,
    page: integer(params.get('page'), 0, 0, 2147483647), size: integer(params.get('size'), 20, 1, 50) }
}
export function orderParams(query: OrderQuery): URLSearchParams {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === '' || (key === 'page' && value === 0) || (key === 'size' && value === 20)) continue
    params.set(key, String(value))
  }
  return params
}
export function localOrderTime(value?: string) {
  return value ? new Date(Date.parse(value) + 7 * 3600000).toISOString().slice(0,16) : ''
}
