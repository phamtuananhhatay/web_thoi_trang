import { useEffect, useRef, useState } from 'react'
import { Link, Navigate } from 'react-router'
import type { ComponentType } from 'react'
import type { Cart } from '../../types/cart'
import type { Address } from '../../types/address'
import type { ShippingSelection } from '../../utils/shipping-address'
import { shippingSelection } from '../../utils/shipping-address'
import { getCart } from '../../api/cart'
import { getAddresses } from '../../api/addresses'
import { checkout } from '../../api/orders'
import { useCart } from '../../contexts/CartContext'
import { ApiError, toApiError } from '../../utils/api-error'
import { getAccessToken } from '../../utils/token-storage'
import { checkoutBody, clearCheckoutAttempt, loadCheckoutAttempt, saveCheckoutAttempt } from '../../utils/checkout-attempt'
import type { CheckoutAttempt } from '../../utils/checkout-attempt'
import { Button } from '../ui/Button'
import { ErrorState } from '../ui/DataState'
interface Data { cart: Cart; addresses: Address[] }
export function CheckoutSubmission({ userId, token, Content }: { userId: number; token: string | null; Content: ComponentType<{ token: string | null; submitting: boolean; submit: (selection: ShippingSelection, note: string, data: Data, changed: (data: Data) => void) => void }> }) {
  const { refresh } = useCart()
  const [restored, setRestored] = useState(() => { try { return { attempt: loadCheckoutAttempt(userId), error: '' } } catch (error) { return { attempt: null, error: toApiError(error).message } } })
  const [attempt, setAttempt] = useState<CheckoutAttempt | null>(restored.attempt)
  const [message, setMessage] = useState(restored.error)
  const [busy, setBusy] = useState(false)
  const [details, setDetails] = useState<string[]>([])
  const locked = useRef(false)
  const alive = useRef(false)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  const valid = () => alive.current && getAccessToken() === token
  async function send(existing: CheckoutAttempt) {
    try {
      const result = await checkout(existing.request, existing.key)
      if (!valid()) return
      if (!result.order.orderCode) throw new ApiError('Chưa xác định được mã đơn. Hãy thử lại cùng lượt đặt hàng.')
      const completed = { ...existing, orderCode: result.order.orderCode }
      // Nếu dọn storage thất bại, vẫn giữ key cũ để không phát sinh một đơn mới.
      try { saveCheckoutAttempt(completed); clearCheckoutAttempt() } catch { /* replay vẫn dùng key đã lưu */ }
      setAttempt(completed)
      void refresh()
    } catch (failure) {
      if (!valid()) return
      const error = toApiError(failure)
      setDetails(Object.values(error.fieldErrors))
      if ([400, 403, 404, 409].includes(error.status ?? 0)) {
        try { clearCheckoutAttempt(); setAttempt(null) } catch { setAttempt(existing) }
        void refresh()
      }
      setMessage(error.status === 409 ? `Chưa thể đặt hàng: ${error.message}. Giỏ hàng sẽ được đọc lại để bạn kiểm tra.` : error.status && error.status < 500 ? error.message : 'Chưa xác nhận được kết quả đặt hàng. Chỉ thử lại lượt này, không tạo lượt mới.')
    }
  }
  async function submit(selection: ShippingSelection, note: string, data: Data, changed: (data: Data) => void) {
    if (locked.current || restored.error || attempt || !valid()) return
    locked.current = true; setBusy(true); setMessage(''); setDetails([])
    try {
      const [cart, addresses] = await Promise.all([getCart(), getAddresses()])
      if (!valid()) return
      if (!cart.canCheckout || !cart.items.length) { changed({ cart, addresses }); throw new ApiError('Giỏ hàng chưa đủ điều kiện đặt hàng.') }
      let address
      try { address = shippingSelection(selection, addresses) }
      catch (error) { changed({ cart, addresses }); throw error }
      if (JSON.stringify(cart) !== JSON.stringify(data.cart) ||
          (address.addressId !== undefined && JSON.stringify(addresses.find(a => a.id === address.addressId)) !== JSON.stringify(data.addresses.find(a => a.id === address.addressId)))) {
        changed({ cart, addresses }); throw new ApiError('Giỏ hàng hoặc địa chỉ đã thay đổi. Vui lòng xem lại trước khi xác nhận.')
      }
      const next = { userId, key: crypto.randomUUID(), request: checkoutBody({ ...address, note }) }
      saveCheckoutAttempt(next)
      setAttempt(next)
      await send(next)
    } catch (error) { if (valid()) setMessage(toApiError(error).message) }
    finally { locked.current = false; if (valid()) setBusy(false) }
  }
  async function retry() {
    if (locked.current || !attempt || !valid()) return
    locked.current = true; setBusy(true); setMessage(''); setDetails([])
    try { await send(attempt) } finally { locked.current = false; if (valid()) setBusy(false) }
  }
  if (attempt?.orderCode) return <Navigate replace to={`/checkout/success/${encodeURIComponent(attempt.orderCode)}`} />
  if (restored.error) return <ErrorState message={restored.error} retryLabel="Thử đọc lại lượt đã lưu" onRetry={() => {
    try { const value = loadCheckoutAttempt(userId); setRestored({ attempt: value, error: '' }); setAttempt(value); setMessage('') }
    catch (error) { setMessage(toApiError(error).message) }
  }} />
  return <>{message && <ErrorState message={message} />}{details.length > 0 && <ul className="list-inside list-disc text-red-800">{details.map((detail, index) => <li key={index}>{detail}</li>)}</ul>}{attempt ? <div className="space-y-4"><h1 className="font-brand text-3xl">Đang xác minh kết quả đặt hàng</h1><p role="status">Lượt đặt hàng này chưa có kết quả xác nhận. Thử lại sẽ dùng cùng mã và thông tin đã gửi, kể cả khi giỏ hiện đã rỗng. Không bắt đầu lượt đặt khác cho tới khi có kết quả.</p><Button loading={busy} onClick={() => { void retry() }}>Thử lại lượt đặt hàng</Button></div> : <><Content token={token} submitting={busy} submit={submit} /><Link to="/cart" className="mt-5 inline-block underline">Kiểm tra lại giỏ hàng</Link></>}</>
}

