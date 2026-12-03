import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { getAdminOrder, cancelAdminOrder, changeAdminOrderStatus } from '../api/admin-orders'
import type { Order, OrderStatus } from '../types/order'
import { OrderSnapshot } from '../components/orders/OrderSnapshot'
import { orderStatusLabels } from '../utils/order-display'
import { toApiError } from '../utils/api-error'
import { getAccessToken } from '../utils/token-storage'
import { useAuth } from '../contexts/useAuth'
import { Button } from '../components/ui/Button'
import { Modal } from '../components/ui/Modal'
import { LoadingState, ErrorState } from '../components/ui/DataState'

const nextStatuses: Partial<Record<OrderStatus, OrderStatus[]>> = {
  PENDING: ['CONFIRMED'], CONFIRMED: ['PREPARING'], PREPARING: ['SHIPPING'],
  SHIPPING: ['DELIVERED', 'DELIVERY_FAILED'], DELIVERY_FAILED: ['RETURNED'],
}
export function AdminOrderDetailPage() {
  const { orderCode = '' } = useParams()
  const { state } = useAuth()
  const token = getAccessToken()
  if (state.status !== 'authenticated') return null
  return <Detail key={`${state.user.id}:${token}:${orderCode}`} code={orderCode} token={token} userId={state.user.id} />
}
function Detail({ code, token, userId }: { code: string; token: string | null; userId: number }) {
  const [order, setOrder] = useState<Order | null>(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [reading, setReading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [uncertain, setUncertain] = useState(false)
  const [action, setAction] = useState<{ from: OrderStatus; to: OrderStatus | 'CANCEL' } | null>(null)
  const [reason, setReason] = useState('')
  const [received, setReceived] = useState(false)
  const [formError, setFormError] = useState('')
  const [now, setNow] = useState(() => Date.now())
  const alive = useRef(false), locked = useRef(false), sequence = useRef(0)
  const controller = useRef<AbortController | null>(null)
  const valid = useCallback(() => alive.current && getAccessToken() === token, [token])
  const cancelRead = useCallback(() => { controller.current?.abort(); ++sequence.current }, [])
  const load = useCallback(async () => {
    controller.current?.abort(); const abort = new AbortController(); controller.current = abort
    const version = ++sequence.current
    if (valid()) { setReading(true); setError('') }
    try {
      const result = await getAdminOrder(code, abort.signal)
      if (!valid() || abort.signal.aborted || sequence.current !== version) return false
      setOrder(result); setUncertain(false); setAction(null); return true
    } catch (e) {
      if (valid() && !abort.signal.aborted && sequence.current === version) {
        const failure = toApiError(e)
        setOrder(null); setError(failure.status === 403 ? 'Bạn không có quyền xem đơn hàng này.' : failure.status === 404 ? 'Không tìm thấy đơn hàng.' : failure.message)
      }
      return false
    } finally { if (valid() && sequence.current === version) setReading(false) }
  }, [code, valid])
  useEffect(() => {
    alive.current = true
    void Promise.resolve().then(() => { if (valid()) void load() })
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => { alive.current = false; cancelRead(); window.clearInterval(timer) }
  }, [load, valid, cancelRead])
  function open(to: OrderStatus | 'CANCEL') {
    if (!order || busy || reading || uncertain) return
    setAction({ from: order.orderStatus, to }); setReason(''); setReceived(false); setFormError('')
  }
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!order || !action || locked.current || reading || uncertain || !valid()) return
    const required = ['CANCEL', 'DELIVERY_FAILED', 'RETURNED'].includes(action.to)
    if (reason.length > 1000 || (required && !reason.trim())) { setFormError('Nhập lý do không trống, tối đa 1.000 ký tự.'); return }
    if (action.to === 'RETURNED' && !received) { setFormError('Cần xác nhận đã nhận đủ hàng còn bán được.'); return }
    if (action.to === 'CONFIRMED' && Date.parse(order.expiresAt) <= Date.now()) { setFormError('Đơn đã quá hạn xác nhận. Hãy tải lại đơn.'); return }
    locked.current = true; setBusy(true); setMessage(''); setFormError(''); setUncertain(true)
    controller.current?.abort(); ++sequence.current
    try {
      if (action.to === 'CANCEL') await cancelAdminOrder(code, { reason: reason.trim() })
      else await changeAdminOrderStatus(code, { fromStatus: action.from, toStatus: action.to, reason: reason.trim() || null })
      if (!valid()) return
      setAction(null); setMessage('Thao tác đã được máy chủ xác nhận. Đang đọc lại đơn hàng.')
      await load()
    } catch (e) {
      if (!valid()) return
      const failure = toApiError(e)
      setAction(null)
      setMessage(failure.status === 409 ? 'Trạng thái hoặc hạn đơn đã thay đổi (409). Đang tải lại; thao tác cũ không được gửi tiếp.' : failure.status === undefined || failure.status >= 500 ? 'Chưa xác định kết quả thao tác. Đọc lại đơn để xác minh; không tự gửi lại yêu cầu.' : failure.message)
      await load()
    } finally { locked.current = false; if (valid()) setBusy(false) }
  }
  const expired = order?.orderStatus === 'PENDING' && Date.parse(order.expiresAt) <= now
  return <section className="space-y-6">
    <Link className="underline" to="/admin/orders">Về danh sách đơn hàng</Link>
    <h1 className="text-3xl font-medium">Đơn hàng {code}</h1>
    {message && <p role="status">{message}</p>}
    {error && <ErrorState message={error} onRetry={busy ? undefined : () => void load()} />}
    {(reading || busy) && <LoadingState message={busy ? 'Đang xử lý đơn…' : 'Đang đọc đơn…'} />}
    <Button variant="secondary" disabled={reading || busy} onClick={() => void load()}>Tải lại đơn hàng</Button>
    {uncertain && <p role="alert">Cần đọc lại đơn thành công trước khi thao tác tiếp.</p>}
    {order && <>
      <OrderSnapshot order={order} currentUserId={userId} />
      {expired && <p role="alert">Đã quá hạn xác nhận. Máy chủ sẽ quyết định trạng thái sau cùng.</p>}
      <div className="flex flex-wrap gap-3">{(nextStatuses[order.orderStatus] ?? []).map((to) => <Button key={to} disabled={busy || reading || uncertain || (to === 'CONFIRMED' && Boolean(expired))} onClick={() => open(to)}>{orderStatusLabels[to]}</Button>)}
        {['PENDING', 'CONFIRMED', 'PREPARING'].includes(order.orderStatus) && <Button disabled={busy || reading || uncertain} variant="secondary" onClick={() => open('CANCEL')}>Hủy đơn</Button>}
      </div>
    </>}
    <Modal open={action !== null} title={action?.to === 'CANCEL' ? 'Xác nhận hủy đơn' : `Xác nhận ${action ? orderStatusLabels[action.to as OrderStatus].toLowerCase() : 'chuyển trạng thái'}`} dismissible={!busy} onClose={() => setAction(null)}>
      {action && <form onSubmit={submit}><fieldset disabled={busy} className="space-y-4">
        <p>Đơn {code}: {orderStatusLabels[action.from]} → {action.to === 'CANCEL' ? 'Đã hủy' : orderStatusLabels[action.to]}</p>
        {formError && <ErrorState message={formError} />}
        <label className="block">Lý do {['CANCEL', 'DELIVERY_FAILED', 'RETURNED'].includes(action.to) ? '(bắt buộc)' : '(tùy chọn)'}<textarea className="input mt-2" required={['CANCEL', 'DELIVERY_FAILED', 'RETURNED'].includes(action.to)} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} /></label>
        <p>{reason.length}/1.000 ký tự</p>
        {action.to === 'RETURNED' && <label className="flex gap-2"><input required type="checkbox" checked={received} onChange={(e) => setReceived(e.target.checked)} />Tôi xác nhận đã nhận đủ hàng hoàn và hàng còn bán được.</label>}
        <Button type="submit" loading={busy} disabled={reading}>Xác nhận</Button>
      </fieldset></form>}
    </Modal>
  </section>
}
