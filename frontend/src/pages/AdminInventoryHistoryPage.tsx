import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { getInventoryTransactions } from '../api/inventory'
import type { InventoryHistoryQuery, InventoryTransaction, InventoryTransactionType } from '../types/inventory'
import type { PagedResponse } from '../types/api'
import { orderInstant } from '../utils/order-query'
import { toApiError } from '../utils/api-error'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { Pagination } from '../components/ui/Pagination'
import { LoadingState, ErrorState, EmptyState } from '../components/ui/DataState'

const types: Record<InventoryTransactionType, string> = { IMPORT: 'Nhập kho', EXPORT: 'Xuất kho', ADJUST: 'Kiểm kê', ORDER_DEDUCT: 'Trừ kho đặt hàng', ORDER_RESTOCK: 'Hoàn kho đơn hàng' }

export function AdminInventoryHistoryPage() {
  const [query, setQuery] = useState<InventoryHistoryQuery>({ page: 0, size: 20 })
  const [data, setData] = useState<PagedResponse<InventoryTransaction> | null>(null)
  const [error, setError] = useState('')
  const [filterError, setFilterError] = useState('')
  const [loading, setLoading] = useState(true)
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    void Promise.resolve().then(() => { if (!controller.signal.aborted) { setLoading(true); setError('') } })
    getInventoryTransactions(query, controller.signal).then((result) => { if (!controller.signal.aborted) setData(result) }).catch((e) => { if (!controller.signal.aborted) setError(toApiError(e).message) }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [query, retry])
  return <section className="space-y-6">
    <h1 className="text-3xl font-medium">Lịch sử kho</h1><Link to="/admin/inventory" className="underline">Về tồn kho</Link>
    <form className="flex flex-wrap items-end gap-4" onSubmit={(e) => {
      e.preventDefault(); const values = new FormData(e.currentTarget)
      const fromLocal = String(values.get('from') ?? ''), toLocal = String(values.get('to') ?? '')
      const from = fromLocal ? orderInstant(`${fromLocal}+07:00`) : undefined
      const to = toLocal ? orderInstant(`${toLocal}+07:00`) : undefined
      if ((fromLocal && !from) || (toLocal && !to) || (from && to && from >= to)) { setFilterError('Ngày giờ không hợp lệ hoặc mốc bắt đầu không trước mốc kết thúc.'); return }
      setFilterError(''); setQuery({ sku: String(values.get('sku') ?? '').trim() || undefined, type: String(values.get('type') ?? '') as InventoryTransactionType || undefined, from, to, page: 0, size: 20 })
    }}>
      <Input label="SKU" name="sku" />
      <label>Loại giao dịch<select name="type" className="input mt-2"><option value="">Tất cả</option>{Object.entries(types).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
      <Input label="Từ (giờ Việt Nam)" type="datetime-local" name="from" />
      <Input label="Đến (giờ Việt Nam)" type="datetime-local" name="to" />
      <Button type="submit">Lọc</Button><Button variant="secondary" disabled={loading} onClick={() => setRetry((n) => n + 1)}>Tải lại</Button>
    </form>
    {filterError && <ErrorState message={filterError} />}
    {error && <ErrorState message={error} onRetry={() => setRetry((n) => n + 1)} />}
    {loading ? <LoadingState /> : !error && data && <>
      {!data.items.length ? <EmptyState message="Không có giao dịch phù hợp bộ lọc." /> : <div className="overflow-x-auto"><table className="w-full min-w-[1000px] bg-white text-left"><thead><tr>{['Mã / Thời gian', 'SKU', 'Loại', 'Biến động', 'Tồn sau', 'Ghi chú', 'Đơn liên quan', 'Tác nhân'].map((label) => <th className="border-b p-3" key={label}>{label}</th>)}</tr></thead><tbody>{data.items.map((t) => <tr key={t.id}>
        <td className="border-b p-3">#{t.id}<p>{new Date(t.createdAt).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}</p></td>
        <td className="border-b p-3">{t.sku}</td><td className="border-b p-3">{types[t.type]}</td><td className="border-b p-3">{t.quantityChange > 0 ? '+' : ''}{t.quantityChange}</td><td className="border-b p-3">{t.quantityAfter}</td>
        <td className="whitespace-pre-wrap border-b p-3">{t.note || '—'}</td><td className="border-b p-3">{t.orderId === null ? '—' : `ID ${t.orderId}`}</td>
        <td className="border-b p-3">{t.actorType === 'SYSTEM' ? 'Hệ thống (SYSTEM)' : `${t.createdByName || 'Người dùng'} (USER${t.createdBy === null ? '' : ` #${t.createdBy}`})`}</td>
      </tr>)}</tbody></table></div>}
      <Pagination page={query.page ?? 0} totalPages={data.totalPages} onPageChange={(page) => setQuery((q) => ({ ...q, page }))} />
    </>}
  </section>
}
