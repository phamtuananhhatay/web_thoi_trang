import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../contexts/useAuth'
import { getInventory, getInventoryTransactions, importStock, exportStock, adjustStock, updateInventoryThreshold } from '../api/inventory'
import type { InventoryItem, InventoryQuery, InventoryTransaction } from '../types/inventory'
import type { PagedResponse } from '../types/api'
import { toApiError } from '../utils/api-error'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { Modal } from '../components/ui/Modal'
import { Pagination } from '../components/ui/Pagination'
import { LoadingState, EmptyState, ErrorState } from '../components/ui/DataState'

type Action = 'import' | 'export' | 'adjust' | 'threshold'
const labels: Record<Action, string> = { import: 'Nhập kho', export: 'Xuất kho', adjust: 'Kiểm kê', threshold: 'Sửa ngưỡng cảnh báo' }

export function AdminInventoryPage() {
  const { state } = useAuth()
  const admin = state.user?.role === 'ADMIN'
  const [query, setQuery] = useState<InventoryQuery>({ page: 0, size: 20, lowStock: false })
  const [data, setData] = useState<PagedResponse<InventoryItem> | null>(null)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState<{ item: InventoryItem; action: Action } | null>(null)
  const [quantity, setQuantity] = useState('')
  const [note, setNote] = useState('')
  const [formError, setFormError] = useState('')
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [uncertain, setUncertain] = useState<InventoryItem | null>(null)
  const [verification, setVerification] = useState<{ stock: InventoryItem | null; transactions: InventoryTransaction[] } | null>(null)
  const [verifying, setVerifying] = useState(false)
  const [verifyError, setVerifyError] = useState('')
  const active = useRef(true)
  const locked = useRef(false)
  const verifyingLock = useRef(false)
  useEffect(() => { active.current = true; return () => { active.current = false } }, [])
  useEffect(() => {
    const controller = new AbortController()
    void Promise.resolve().then(() => { if (!controller.signal.aborted) { setLoading(true); setError('') } })
    getInventory(query, controller.signal).then((result) => { if (!controller.signal.aborted) setData(result) }).catch((e) => { if (!controller.signal.aborted) setError(toApiError(e).message) }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [query, retry])
  function open(item: InventoryItem, action: Action) {
    if (busy || uncertain || (action === 'threshold' && !admin)) return
    setSelected({ item, action }); setQuantity(action === 'adjust' ? String(item.quantityAvailable) : action === 'threshold' ? String(item.lowStockThreshold) : '')
    setNote(''); setFormError(''); setConfirm(false)
  }
  function prepare(e: FormEvent) {
    e.preventDefault()
    if (!selected) return
    const value = Number(quantity)
    if (!quantity.trim() || !Number.isInteger(value) || value < (['import', 'export'].includes(selected.action) ? 1 : 0) || value > 2147483647) {
      setFormError('Nhập số nguyên hợp lệ trong phạm vi 0–2.147.483.647; nhập/xuất phải lớn hơn 0.'); return
    }
    if (['export', 'adjust'].includes(selected.action) && !note.trim()) { setFormError('Xuất kho và kiểm kê bắt buộc ghi chú.'); return }
    if (selected.action === 'export' && value > selected.item.quantityAvailable) { setFormError('Số lượng xuất vượt tồn đang hiển thị. Hãy tải lại tồn để kiểm tra.'); return }
    setFormError(''); setConfirm(true)
  }
  async function execute() {
    if (!selected || locked.current || uncertain || (selected.action === 'threshold' && !admin)) return
    const { item, action } = selected
    locked.current = true; setBusy(true); setFormError(''); setMessage('')
    try {
      const value = Number(quantity)
      const result = action === 'import' ? await importStock({ variantId: item.variantId, quantity: value, note: note.trim() || undefined })
        : action === 'export' ? await exportStock({ variantId: item.variantId, quantity: value, note: note.trim() })
        : action === 'adjust' ? await adjustStock({ variantId: item.variantId, newQuantity: value, note: note.trim() })
        : await updateInventoryThreshold({ variantId: item.variantId, lowStockThreshold: value })
      if (!active.current) return
      setSelected(null)
      setMessage('quantityAfter' in result ? `Đã ghi giao dịch #${result.id} cho ${item.sku}. Tồn sau giao dịch: ${result.quantityAfter}.` : `Đã lưu ngưỡng ${result.lowStockThreshold} cho ${item.sku}.`)
      setRetry((n) => n + 1)
    } catch (e) {
      if (!active.current) return
      const failure = toApiError(e)
      if (failure.status === undefined || failure.status >= 500) {
        setUncertain(item); setVerification(null); setSelected(null)
        setVerifyError('Chưa xác định thao tác đã ghi hay chưa. Không gửi lại trước khi đối chiếu tồn và lịch sử.')
      } else {
        setFormError([failure.message, ...Object.values(failure.fieldErrors)].join(' ')); setConfirm(false)
      }
      setRetry((n) => n + 1)
    } finally { locked.current = false; if (active.current) setBusy(false) }
  }
  async function verify() {
    if (!uncertain || verifyingLock.current) return
    verifyingLock.current = true; setVerifying(true); setVerifyError('')
    try {
      const [stocks, history] = await Promise.all([getInventory({ keyword: uncertain.sku, page: 0, size: 50 }), getInventoryTransactions({ sku: uncertain.sku, page: 0, size: 10 })])
      if (active.current) setVerification({ stock: stocks.items.find((s) => s.variantId === uncertain.variantId) ?? null, transactions: history.items })
    } catch (e) { if (active.current) setVerifyError(toApiError(e).message) }
    finally { verifyingLock.current = false; if (active.current) setVerifying(false) }
  }
  return <section className="space-y-6">
    <h1 className="text-3xl font-medium">Tồn kho</h1>
    <Link className="underline" to="/admin/inventory/transactions">Lịch sử kho</Link>
    <form className="flex flex-wrap items-end gap-4" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); setQuery({ page: 0, size: 20, keyword: String(f.get('keyword') ?? '').trim() || undefined, lowStock: f.get('lowStock') === 'on' }) }}>
      <Input label="Tìm sản phẩm hoặc SKU" name="keyword" />
      <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="lowStock" />Chỉ tồn thấp</label>
      <Button type="submit" disabled={busy}>Lọc</Button><Button variant="secondary" disabled={loading || busy} onClick={() => setRetry((n) => n + 1)}>Tải lại tồn</Button>
    </form>
    {message && <p role="status">{message}</p>}
    {uncertain && <section className="space-y-3 border border-amber-500 bg-amber-50 p-5">
      <h2 className="text-xl">Cần xác minh giao dịch của {uncertain.sku}</h2>
      <p>Các thao tác ghi tạm khóa. Đọc lại dữ liệu và đối chiếu trước khi bắt đầu thao tác mới.</p>
      {verifyError && <ErrorState message={verifyError} />}
      <Button loading={verifying} onClick={() => void verify()}>Đọc lại tồn và lịch sử</Button>
      {verification && <><p>Tồn hiện tại: {verification.stock?.quantityAvailable ?? 'Không tìm thấy SKU'}; ngưỡng: {verification.stock?.lowStockThreshold ?? '—'}.</p>
        <div className="overflow-x-auto"><table className="w-full text-left"><thead><tr><th>Giao dịch</th><th>Thời gian</th><th>Loại</th><th>Biến động</th><th>Tồn sau</th><th>Ghi chú</th></tr></thead><tbody>{verification.transactions.map((t) => <tr key={t.id}><td>#{t.id}</td><td>{new Date(t.createdAt).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}</td><td>{t.type}</td><td>{t.quantityChange}</td><td>{t.quantityAfter}</td><td>{t.note || '—'}</td></tr>)}</tbody></table></div>
        {!verification.transactions.length && <p>Chưa có giao dịch.</p>}
        <Button disabled={!verification.stock || verifying} onClick={() => { setUncertain(null); setVerification(null) }}>Tôi đã đối chiếu kết quả, cho phép thao tác mới</Button>
      </>}
    </section>}
    {error && <ErrorState message={error} onRetry={() => setRetry((n) => n + 1)} />}
    {loading ? <LoadingState /> : !error && data && <>
      {!data.items.length ? <EmptyState message="Không có SKU phù hợp bộ lọc." /> : <div className="overflow-x-auto"><table className="w-full min-w-[950px] bg-white text-left"><thead><tr>{['Sản phẩm / SKU', 'Tồn khả dụng', 'Ngưỡng cảnh báo', 'Trạng thái', 'Thao tác'].map((h) => <th key={h} className="border-b p-3">{h}</th>)}</tr></thead><tbody>{data.items.map((item) => <tr key={item.variantId}>
        <td className="border-b p-3"><Link className="underline" to={`/admin/products/${item.productId}`}>{item.productName}</Link><p>{item.sku}</p>{(!item.productActive || !item.variantActive) && <p className="text-sm text-stone-600">Sản phẩm hoặc SKU đã ẩn</p>}</td>
        <td className="border-b p-3">{item.quantityAvailable}</td><td className="border-b p-3">{item.lowStockThreshold}</td><td className="border-b p-3">{item.lowStock ? 'Tồn thấp' : 'Bình thường'}</td>
        <td className="border-b p-3"><div className="flex flex-wrap gap-2">{(['import', 'export', 'adjust', ...(admin ? ['threshold'] : [])] as Action[]).map((action) => <Button key={action} disabled={busy || Boolean(uncertain)} variant="secondary" onClick={() => open(item, action)}>{labels[action]}</Button>)}</div></td>
      </tr>)}</tbody></table></div>}
      <Pagination page={query.page ?? 0} totalPages={data.totalPages} disabled={busy} onPageChange={(page) => setQuery((q) => ({ ...q, page }))} />
    </>}
    <Modal open={selected !== null} title={selected ? labels[selected.action] : 'Thao tác kho'} dismissible={!busy} onClose={() => setSelected(null)}>
      {selected && <div className="space-y-4">
        <p>{selected.item.productName} · SKU {selected.item.sku}</p><p>Tồn đang hiển thị: {selected.item.quantityAvailable}. Máy chủ kiểm tra tồn tại lúc ghi.</p>
        {formError && <ErrorState message={formError} />}
        {!confirm ? <form onSubmit={prepare}><fieldset disabled={busy} className="space-y-4">
          <Input label={selected.action === 'adjust' ? 'Tồn thực tế sau kiểm kê' : selected.action === 'threshold' ? 'Ngưỡng cảnh báo mới' : 'Số lượng'} required type="number" min={['import', 'export'].includes(selected.action) ? 1 : 0} max={2147483647} step="1" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
          {selected.action !== 'threshold' && <label className="block">Ghi chú {['export', 'adjust'].includes(selected.action) ? '(bắt buộc)' : '(tùy chọn)'}<textarea className="input mt-2" required={['export', 'adjust'].includes(selected.action)} value={note} onChange={(e) => setNote(e.target.value)} /></label>}
          {selected.action === 'adjust' && <p>Kiểm kê đặt tồn bằng số đếm thực tế, không phải số lượng cộng hoặc trừ.</p>}
          <Button type="submit">Tiếp tục</Button>
        </fieldset></form> : <div className="space-y-4">
          <p>Xác nhận {labels[selected.action].toLowerCase()} SKU {selected.item.sku} với {selected.action === 'adjust' ? 'tồn thực tế' : selected.action === 'threshold' ? 'ngưỡng mới' : 'số lượng'}: <strong>{quantity}</strong>?</p>
          {note && <p className="whitespace-pre-wrap">Ghi chú: {note}</p>}
          <div className="flex gap-3"><Button loading={busy} onClick={() => void execute()}>Xác nhận</Button><Button disabled={busy} variant="secondary" onClick={() => setConfirm(false)}>Quay lại sửa</Button></div>
        </div>}
      </div>}
    </Modal>
  </section>
}
