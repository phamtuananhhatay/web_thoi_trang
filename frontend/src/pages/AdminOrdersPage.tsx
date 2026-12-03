import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { getAdminOrders } from '../api/admin-orders'
import type { Order, OrderQuery, OrderStatus } from '../types/order'
import type { PagedResponse } from '../types/api'
import { orderInstant } from '../utils/order-query'
import { formatOrderTime, orderStatusLabels } from '../utils/order-display'
import { toApiError } from '../utils/api-error'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { Pagination } from '../components/ui/Pagination'
import { LoadingState, ErrorState, EmptyState } from '../components/ui/DataState'

export function AdminOrdersPage() {
  const [query, setQuery] = useState<OrderQuery>({ page: 0, size: 20 })
  const [data, setData] = useState<PagedResponse<Order> | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filterError, setFilterError] = useState('')
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    void Promise.resolve().then(() => { if (!controller.signal.aborted) { setLoading(true); setError('') } })
    getAdminOrders(query, controller.signal).then((result) => { if (!controller.signal.aborted) setData(result) }).catch((e) => { if (!controller.signal.aborted) setError(toApiError(e).message) }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [query, retry])
  return <section className="space-y-6">
    <h1 className="text-3xl font-medium">Đơn hàng</h1>
    <form className="flex flex-wrap items-end gap-4" onSubmit={(e) => {
      e.preventDefault(); const values = new FormData(e.currentTarget)
      const start = String(values.get('from') ?? ''), end = String(values.get('to') ?? '')
      const from = start ? orderInstant(`${start}+07:00`) : undefined, to = end ? orderInstant(`${end}+07:00`) : undefined
      if ((start && !from) || (end && !to) || (from && to && from >= to)) { setFilterError('Ngày giờ không hợp lệ hoặc khoảng thời gian bị đảo ngược.'); return }
      setFilterError(''); setQuery({ page: 0, size: 20, status: String(values.get('status') ?? '') as OrderStatus || undefined, receiverPhone: String(values.get('phone') ?? '').trim() || undefined, orderCode: String(values.get('code') ?? '').trim() || undefined, from, to })
    }}>
      <Input label="Mã đơn chính xác" name="code" /><Input label="SĐT người nhận chính xác" name="phone" />
      <label>Trạng thái<select name="status" className="input mt-2"><option value="">Tất cả</option>{Object.entries(orderStatusLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
      <Input label="Từ (giờ Việt Nam)" name="from" type="datetime-local" /><Input label="Đến (giờ Việt Nam)" name="to" type="datetime-local" />
      <Button type="submit">Lọc</Button><Button variant="secondary" disabled={loading} onClick={() => setRetry((n) => n + 1)}>Tải lại</Button>
    </form>
    {filterError && <ErrorState message={filterError} />}{error && <ErrorState message={error} onRetry={() => setRetry((n) => n + 1)} />}
    {loading ? <LoadingState /> : !error && data && <>
      {!data.items.length ? <EmptyState message="Không có đơn phù hợp bộ lọc." /> : <div className="overflow-x-auto"><table className="w-full min-w-[850px] bg-white text-left"><thead><tr>{['Mã đơn / Ngày đặt', 'Người nhận', 'Trạng thái', 'Tổng tiền', 'Thanh toán', 'Chi tiết'].map((label) => <th key={label} className="border-b p-3">{label}</th>)}</tr></thead><tbody>{data.items.map((order) => <tr key={order.id}>
        <td className="border-b p-3">{order.orderCode}<p>{formatOrderTime(order.createdAt)}</p></td><td className="border-b p-3">{order.receiverName}<p>{order.receiverPhone}</p></td><td className="border-b p-3">{orderStatusLabels[order.orderStatus]}</td><td className="border-b p-3">{new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(order.totalAmount)}</td><td className="border-b p-3">{order.paymentMethod} · {order.paymentStatus === 'PAID' ? 'Đã thanh toán' : 'Chưa thanh toán'}</td><td className="border-b p-3"><Link className="underline" to={`/admin/orders/${encodeURIComponent(order.orderCode)}`}>Xem</Link></td>
      </tr>)}</tbody></table></div>}
      <Pagination page={query.page} totalPages={data.totalPages} onPageChange={(page) => setQuery((q) => ({ ...q, page }))} />
    </>}
  </section>
}
