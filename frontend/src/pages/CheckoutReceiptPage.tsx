import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { isCancel } from 'axios'
import { cancelOrder, getOrder } from '../api/orders'
import type { Order } from '../types/order'
import { toApiError, ApiError } from '../utils/api-error'
import { OrderSnapshot } from '../components/orders/OrderSnapshot'
import { orderParams, parseOrderQuery } from '../utils/order-query'
import { useAuth } from '../contexts/useAuth'
import { useCart } from '../contexts/CartContext'
import { useOrderAutoRefresh } from '../hooks/useOrderAutoRefresh'
import { getAccessToken } from '../utils/token-storage'
import { ErrorState, LoadingState } from '../components/ui/DataState'
import { Button } from '../components/ui/Button'
import { Modal } from '../components/ui/Modal'
type State = { status: 'loading' } | { status: 'error'; message: string; code?: number } | { status: 'success'; order: Order }
function Receipt({ orderCode, token, userId, accountDetail }: { orderCode: string; token: string | null; userId: number; accountDetail: boolean }) {
  const [params] = useSearchParams()
  const listQuery = orderParams(parseOrderQuery(new URLSearchParams(params.get('listQuery') ?? ''))).toString()
  const { refresh } = useCart()
  const [state, setState] = useState<State>({ status: 'loading' })
  const [reading, setReading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [reason, setReason] = useState('')
  const [message, setMessage] = useState('')
  const [success, setSuccess] = useState(false)
  const alive = useRef(false), locked = useRef(false), version = useRef(0)
  const request = useRef<AbortController | null>(null)
  const valid = useCallback(() => alive.current && getAccessToken() === token, [token])
  const cancelRead = useCallback(() => { ++version.current; request.current?.abort() }, [])
  const load = useCallback(async (force = false) => {
    if (!valid() || (locked.current && !force)) return false
    cancelRead(); const sequence = version.current, controller = new AbortController(); request.current = controller
    setReading(true)
    try {
      const order = await getOrder(orderCode, controller.signal)
      if (!valid() || controller.signal.aborted || version.current !== sequence) return false
      setState({ status: 'success', order })
      if (order.orderStatus !== 'PENDING') setConfirm(false)
      void refresh(); return true
    } catch (failure) {
      if (valid() && !controller.signal.aborted && version.current === sequence) {
        const error = toApiError(failure); setState({ status: 'error', message: error.message, code: error.status }); setConfirm(false)
      }
      return false
    } finally { if (valid() && version.current === sequence) setReading(false) }
  }, [valid, orderCode, refresh, cancelRead])
  useEffect(() => { alive.current = true; void Promise.resolve().then(() => load()); return () => { alive.current = false; cancelRead() } }, [load, cancelRead])
  const reload = useCallback(() => { void load() }, [load])
  useOrderAutoRefresh(reload, state.status === 'success' && state.order.orderStatus === 'PENDING')
  async function cancel() {
    if (locked.current || reading || state.status !== 'success' || state.order.orderStatus !== 'PENDING' || reason.length > 1000 || !valid()) return
    locked.current = true; setBusy(true); setSuccess(false); setMessage(''); cancelRead()
    try {
      const order = await cancelOrder(orderCode, reason.trim() ? { reason: reason.trim() } : {})
      if (!valid()) return
      if (order.orderCode !== orderCode || order.orderStatus !== 'CANCELLED') throw new ApiError('Chưa xác nhận được trạng thái hủy.')
      setState({ status: 'success', order }); setConfirm(false); setSuccess(true); setMessage('Đã hủy đơn hàng thành công.')
      await load(true)
    } catch (failure) {
      if (!valid() || isCancel(failure)) return
      const error = toApiError(failure); setConfirm(false); setSuccess(false)
      setMessage(error.status === 409 ? 'Đơn không còn ở trạng thái cho phép hủy. Đang đọc lại thông tin mới nhất.' : error.status ? error.message : 'Chưa xác nhận được kết quả yêu cầu hủy. Hãy kiểm tra trạng thái đơn trước khi thao tác lại.')
      await load(true)
    } finally { locked.current = false; if (valid()) setBusy(false) }
  }
  return <section className="space-y-7">
    <h1 className="font-brand text-4xl">Thông tin đơn hàng</h1>
    {message && <p role={success ? 'status' : 'alert'} className={success ? 'text-green-800' : 'text-red-800'}>{message}</p>}
    {(reading || busy) && <LoadingState message={busy ? 'Đang xử lý yêu cầu hủy…' : 'Đang đọc thông tin đơn hàng…'} />}
    {state.status === 'loading' && !reading && <LoadingState />}
    {state.status === 'error' && <ErrorState message={state.code === 403 ? 'Bạn không có quyền xem đơn hàng này.' : state.code === 404 ? 'Không tìm thấy đơn hàng này.' : state.message} onRetry={reload} />}
    {state.status === 'success' && <>
      <div className="flex flex-wrap items-center justify-between gap-4"><p className="break-words text-xl font-medium">Mã đơn: {state.order.orderCode}</p><Button variant="secondary" disabled={reading || busy} onClick={reload}>Tải lại đơn hàng</Button></div>
      <OrderSnapshot order={state.order} currentUserId={userId} />
      {state.order.orderStatus === 'PENDING' && <Button variant="secondary" disabled={reading || busy} onClick={() => { setReason(''); setMessage(''); setConfirm(true) }}>Hủy đơn hàng</Button>}
    </>}
    <Modal open={confirm && state.status === 'success' && state.order.orderStatus === 'PENDING'} title="Xác nhận hủy đơn hàng" description={`Bạn muốn hủy đơn ${orderCode}?`} dismissible={!busy} onClose={() => setConfirm(false)}>
      <label className="block font-medium">Lý do hủy (không bắt buộc)<textarea className="input mt-2" name="reason" maxLength={1000} rows={3} disabled={busy} value={reason} onChange={event => setReason(event.target.value)} /></label>
      <p className="my-3 text-sm">{reason.length}/1.000 ký tự</p><div className="flex gap-3"><Button loading={busy} disabled={reading || reason.length > 1000} onClick={() => { void cancel() }}>Xác nhận hủy</Button><Button variant="secondary" disabled={busy} onClick={() => setConfirm(false)}>Giữ đơn hàng</Button></div>
    </Modal>
    <div className="flex flex-wrap gap-5"><Link to={`/account/orders${listQuery ? `?${listQuery}` : ''}`} className="underline">Đơn mua</Link>{!accountDetail && <Link to={`/account/orders/${encodeURIComponent(orderCode)}`} className="underline">Chi tiết đơn hàng</Link>}<Link to="/shop" className="underline">Tiếp tục mua sắm</Link><Link to="/cart" className="underline">Xem giỏ hàng</Link></div>
  </section>
}
export function CheckoutReceiptPage({ accountDetail = false }: { accountDetail?: boolean }) {
  const { orderCode = '' } = useParams(), { state } = useAuth(), token = getAccessToken()
  if (state.status !== 'authenticated' || state.user.role !== 'CUSTOMER') return null
  return <Receipt key={`${state.user.id}:${token}:${orderCode}`} orderCode={orderCode} token={token} userId={state.user.id} accountDetail={accountDetail} />
}
