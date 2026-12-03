import { Link } from 'react-router'
import { useEffect, useState } from 'react'
import { useAuth } from '../contexts/useAuth'
import { adminNavigation } from '../app/admin-navigation'
import { getLowStock, getOrderSummary, getRevenue, getTopSelling } from '../api/reports'
import type { ReportQuery } from '../api/reports'
import type { Revenue, OrderSummary, TopSelling } from '../types/reports'
import type { InventoryItem } from '../types/inventory'
import type { PagedResponse } from '../types/api'
import { orderStatusLabels } from '../utils/order-display'
import { toApiError } from '../utils/api-error'
import { Button } from '../components/ui/Button'

const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' })
const vnDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' })
function today(): string {
  const parts = Object.fromEntries(vnDate.formatToParts(new Date()).map((part) => [part.type, part.value]))
  return `${parts.year}-${parts.month}-${parts.day}`
}
function nextDay(date: string): string { const d = new Date(`${date}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10) }
function currentMonth(): string { return `${today().slice(0, 7)}-01` }

export function AdminHomePage() {
  const { state } = useAuth()
  if (state.status !== 'authenticated') return null
  const links = adminNavigation.filter((item) => item.path !== '/admin' && item.roles.includes(state.user.role))
  return <section className="space-y-6">
    <div>
      <h1 className="text-3xl font-medium">Xin chào, {state.user.fullName}</h1>
      <p className="mt-2 text-stone-600">Vai trò: {state.user.role === 'ADMIN' ? 'Quản trị viên' : 'Nhân viên'}. Chọn chức năng để bắt đầu.</p>
      {state.user.role === 'STAFF' && <p className="mt-2 text-stone-600">Bạn có quyền xem sản phẩm và vận hành kho, đơn hàng, khách hàng.</p>}
    </div>
    {state.user.role === 'ADMIN' && <ReportsDashboard key={state.user.id} />}
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {links.map((item) => <Link key={item.path} to={item.path} className="border border-stone-300 bg-white p-6 font-medium hover:bg-nude">{item.label}</Link>)}
    </div>
  </section>
}

function ReportsDashboard() {
  const [fromInput, setFromInput] = useState(currentMonth)
  const [toInput, setToInput] = useState(today)
  const [groupBy, setGroupBy] = useState<'day' | 'month'>('day')
  const [query, setQuery] = useState<ReportQuery & { groupBy: 'day' | 'month' }>({ from: currentMonth(), to: nextDay(today()), groupBy: 'day' })
  const [filterError, setFilterError] = useState('')
  const [retry, setRetry] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [revenue, setRevenue] = useState<Revenue | null>(null)
  const [summary, setSummary] = useState<OrderSummary | null>(null)
  const [top, setTop] = useState<TopSelling | null>(null)
  const [stockPage, setStockPage] = useState(0)
  const [stockRetry, setStockRetry] = useState(0)
  const [stockLoading, setStockLoading] = useState(true)
  const [stockError, setStockError] = useState('')
  const [stock, setStock] = useState<PagedResponse<InventoryItem> | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    void Promise.resolve().then(() => { if (!controller.signal.aborted) { setLoading(true); setError(''); setRevenue(null); setSummary(null); setTop(null) } })
    Promise.all([getRevenue(query, controller.signal), getOrderSummary(query, controller.signal), getTopSelling(query, controller.signal)])
      .then(([r, s, t]) => { if (!controller.signal.aborted) { setRevenue(r); setSummary(s); setTop(t) } })
      .catch((e: unknown) => { if (!controller.signal.aborted) setError(toApiError(e).message) })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [query, retry])
  useEffect(() => {
    const controller = new AbortController()
    void Promise.resolve().then(() => { if (!controller.signal.aborted) { setStockLoading(true); setStockError(''); setStock(null) } })
    getLowStock(stockPage, controller.signal)
      .then((value) => { if (!controller.signal.aborted) setStock(value) })
      .catch((e: unknown) => { if (!controller.signal.aborted) setStockError(toApiError(e).message) })
      .finally(() => { if (!controller.signal.aborted) setStockLoading(false) })
    return () => controller.abort()
  }, [stockPage, stockRetry])

  function apply(from: string, through: string, grouping: 'day' | 'month') {
    if (!from || !through || !Number.isFinite(Date.parse(`${through}T00:00:00Z`))) {
      setFilterError('Chọn đủ ngày bắt đầu và ngày kết thúc.'); return
    }
    const exclusiveTo = nextDay(through)
    const days = (Date.parse(`${exclusiveTo}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000
    if (!from || !through || !Number.isFinite(days) || days < 1 || days > 366) { setFilterError('Chọn kỳ hợp lệ từ 1 đến 366 ngày.'); return }
    setFilterError(''); setFromInput(from); setToInput(through); setGroupBy(grouping)
    setQuery({ from, to: exclusiveTo, groupBy: grouping }); setRetry((n) => n + 1)
  }
  const highest = Math.max(1, ...(revenue?.points.map((point) => point.revenue) ?? []))
  return <section className="space-y-5" aria-labelledby="reports-title">
    <div><h2 id="reports-title" className="text-2xl font-medium">Báo cáo kinh doanh</h2>
      <p className="text-sm text-stone-600">Doanh thu gồm phí giao hàng, chỉ tính đơn đã giao và thu COD theo ngày giao tại Việt Nam. Thống kê trạng thái dùng ngày đặt; tồn thấp là tồn hiện tại.</p></div>
    <form className="flex flex-wrap items-end gap-3" onSubmit={(event) => { event.preventDefault(); apply(fromInput, toInput, groupBy) }}>
      <label className="grid gap-1">Từ ngày<input className="border p-2" type="date" value={fromInput} onChange={(e) => setFromInput(e.target.value)} required /></label>
      <label className="grid gap-1">Đến hết ngày<input className="border p-2" type="date" value={toInput} onChange={(e) => setToInput(e.target.value)} required /></label>
      <label className="grid gap-1">Nhóm theo<select className="border p-2" value={groupBy} onChange={(e) => setGroupBy(e.target.value as 'day' | 'month')}><option value="day">Ngày</option><option value="month">Tháng</option></select></label>
      <Button type="submit">Áp dụng</Button>
      <Button variant="secondary" onClick={() => apply(today(), today(), 'day')}>Hôm nay</Button>
      <Button variant="secondary" onClick={() => apply(currentMonth(), today(), 'day')}>Tháng này</Button>
    </form>
    {filterError && <p role="alert" className="text-red-800">{filterError}</p>}
    {loading && <p role="status">Đang tải báo cáo…</p>}
    {error && <div role="alert"><p>{error}</p><Button variant="secondary" onClick={() => setRetry((n) => n + 1)}>Thử lại báo cáo</Button></div>}
    {!loading && !error && revenue && summary && top && <>
      <div className="grid gap-3 sm:grid-cols-2"><div className="border bg-white p-4"><p>Doanh thu</p><strong className="text-2xl">{money.format(revenue.totalRevenue)}</strong></div><div className="border bg-white p-4"><p>Đơn đã giao</p><strong className="text-2xl">{revenue.totalDeliveredOrders}</strong></div></div>
      <div className="border bg-white p-4"><h3 className="font-medium">Doanh thu theo {query.groupBy === 'day' ? 'ngày' : 'tháng'}</h3>
        <div className="mt-3 flex max-h-64 items-end gap-1 overflow-x-auto" aria-label="Biểu đồ doanh thu">{revenue.points.map((p) => <div key={p.period} className="flex min-w-8 flex-col items-center" title={`${p.period}: ${money.format(p.revenue)}`}><div className="w-5 bg-stone-700" style={{ height: `${Math.max(2, p.revenue / highest * 180)}px` }} /><span className="sr-only">{p.period}: {money.format(p.revenue)}</span></div>)}</div>
        <div className="mt-3 max-h-40 overflow-auto text-sm">{revenue.points.map((p) => <p key={p.period}>{p.period}: {money.format(p.revenue)} · {p.deliveredOrders} đơn</p>)}</div></div>
      <div className="grid gap-4 lg:grid-cols-2"><div className="border bg-white p-4"><h3 className="font-medium">Đơn theo trạng thái</h3><p>Tổng: {summary.totalOrders}</p>{summary.statuses.map((s) => <p key={s.status}>{orderStatusLabels[s.status]}: {s.count} ({s.percentage}%)</p>)}</div>
        <div className="border bg-white p-4"><h3 className="font-medium">Top 5 SKU</h3>{top.items.length === 0 ? <p>Chưa có đơn giao trong kỳ.</p> : top.items.map((item) => <p key={item.variantId}>{item.productName} · {item.sku}: {item.quantity}</p>)}</div></div>
    </>}
    <div className="border bg-white p-4"><h3 className="font-medium">SKU tồn thấp</h3>
      {stockLoading && <p role="status">Đang tải tồn kho…</p>}
      {stockError && <div role="alert"><p>{stockError}</p><Button variant="secondary" onClick={() => setStockRetry((n) => n + 1)}>Thử lại tồn kho</Button></div>}
      {!stockLoading && !stockError && stock && <>{stock.items.length === 0 ? <p>Không có SKU tồn thấp trên trang này.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[500px] text-left"><thead><tr><th>SKU</th><th>Sản phẩm</th><th>Tồn</th><th>Ngưỡng</th><th>Trạng thái</th></tr></thead><tbody>{stock.items.map((item) => <tr key={item.variantId} className="border-t"><td>{item.sku}</td><td>{item.productName}</td><td>{item.quantityAvailable}</td><td>{item.lowStockThreshold}</td><td>{item.productActive && item.variantActive ? 'Đang bán' : 'Đã ẩn'}</td></tr>)}</tbody></table></div>}
        <div className="mt-3 flex items-center gap-3"><Button variant="secondary" disabled={stockPage === 0} onClick={() => setStockPage((p) => p - 1)}>Trước</Button><span>Trang {stockPage + 1}/{Math.max(1, stock.totalPages)}</span><Button variant="secondary" disabled={stock.last} onClick={() => setStockPage((p) => p + 1)}>Sau</Button></div></>}
    </div>
  </section>
}
