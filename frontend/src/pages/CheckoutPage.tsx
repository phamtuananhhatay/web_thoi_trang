import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { getCart } from '../api/cart'
import { getAddresses } from '../api/addresses'
import type { Cart } from '../types/cart'
import type { Address } from '../types/address'
import type { ShippingSelection } from '../utils/shipping-address'
import { toApiError } from '../utils/api-error'
import { useAuth } from '../contexts/useAuth'
import { useCart } from '../contexts/CartContext'
import { getAccessToken } from '../utils/token-storage'
import { CheckoutSubmission } from '../components/account/CheckoutSubmission'
import { ShippingAddressSelector } from '../components/account/ShippingAddressSelector'
import { Button } from '../components/ui/Button'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/DataState'
const currency = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' })
type Data = { cart: Cart; addresses: Address[] }
type State = { status: 'loading' } | { status: 'error'; message: string } | { status: 'success'; data: Data }
function Review({ data, submitting, submit, changed }: { data: Data; submitting: boolean; submit: (selection: ShippingSelection, note: string, data: Data, changed: (data: Data) => void) => void; changed: (data: Data) => void }) {
  const { busy: cartBusy } = useCart()
  const busy = cartBusy || submitting
  const [selection, setSelection] = useState<ShippingSelection | null>(null)
  const [note, setNote] = useState('')
  const [acknowledged, setAcknowledged] = useState(false)
  const { cart, addresses } = data
  const priceChanged = cart.items.some((item) => item.priceChanged)
  if (!cart.items.length) return <><EmptyState message="Giỏ hàng đang trống. Hãy chọn sản phẩm trước khi thanh toán." /><Link to="/shop" className="inline-block underline">Khám phá sản phẩm</Link></>
  return <div className="grid items-start gap-8 lg:grid-cols-2">
    <div className="space-y-6">
      <ShippingAddressSelector addresses={addresses} disabled={busy} onChange={setSelection} />
      <label className="block font-medium">Ghi chú giao hàng<textarea className="input mt-2" name="note" rows={4} maxLength={2000} disabled={busy} value={note} onChange={(event) => setNote(event.target.value)} aria-describedby="note-limit" /></label>
      <p id="note-limit" className="text-sm text-stone-600">{note.length}/2.000 ký tự</p>
      <p>Thanh toán khi nhận hàng (COD).</p>
      {!selection && <p role="status">Hãy chọn hoặc áp dụng thông tin nhận hàng.</p>}
    </div>
    <aside className="space-y-5 border border-stone-200 bg-white p-5" aria-label="Kiểm tra đơn hàng">
      <h2 className="text-2xl">Kiểm tra đơn hàng</h2>
      <ul className="divide-y divide-stone-200">{cart.items.map((item) => <li key={item.id} className="space-y-2 py-4">
        <h3 className="break-words font-medium">{item.productName}</h3><p className="break-words">{[item.sku,item.color,item.size,item.material].filter(Boolean).join(' · ')}</p>
        <p>Số lượng: {item.quantity} · Đơn giá: {currency.format(item.unitPrice)}</p><p>Thành tiền: {currency.format(item.lineSubtotal)}</p>
        {item.inactive && <p role="alert" className="text-red-800">Sản phẩm đã ngừng bán.</p>}
        {!item.inStock && <p role="alert" className="text-red-800">Không đủ tồn kho cho số lượng đã chọn.</p>}
        {item.priceChanged && <p role="alert" className="text-red-800">Giá đã đổi từ {currency.format(item.referenceUnitPrice)} sang {currency.format(item.unitPrice)}.</p>}
      </li>)}</ul>
      <dl className="space-y-3"><div className="flex justify-between gap-3"><dt>Tiền hàng</dt><dd>{currency.format(cart.subtotal)}</dd></div><div className="flex justify-between gap-3"><dt>Phí vận chuyển</dt><dd>{currency.format(cart.shippingFee)}</dd></div><div className="flex justify-between gap-3 border-t pt-3 font-medium"><dt>Tổng thanh toán</dt><dd>{currency.format(cart.total)}</dd></div></dl>
      {!cart.canCheckout && <ErrorState message="Giỏ hàng chưa đủ điều kiện đặt hàng. Vui lòng quay lại giỏ để xử lý sản phẩm được cảnh báo." />}
      {priceChanged && <label className="flex gap-3"><input type="checkbox" disabled={busy} checked={acknowledged} onChange={(event) => setAcknowledged(event.target.checked)} />Tôi đã xem lại giá và tổng tiền mới.</label>}
      {priceChanged && !acknowledged && <p role="status">Cần xác nhận đã xem giá mới trước khi đặt hàng.</p>}
      <Link to="/cart" className="inline-block underline">Quay lại sửa giỏ hàng</Link>
      <Button loading={submitting} disabled={busy || !cart.canCheckout || !selection || note.length > 2000 || (priceChanged && !acknowledged)} onClick={() => { if (selection) submit(selection, note, data, changed) }}>Đặt hàng COD</Button>

    </aside>
  </div>
}
function Checkout({ token, submitting, submit }: { token: string | null; submitting: boolean; submit: (selection: ShippingSelection, note: string, data: Data, changed: (data: Data) => void) => void }) {
  const { refresh, busy } = useCart()
  const [state, setState] = useState<State>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const current = useRef(0)
  useEffect(() => {
    const controller = new AbortController(); const version = ++current.current
    Promise.all([getCart(controller.signal), getAddresses(controller.signal)]).then(([cart, addresses]) => {
      if (!controller.signal.aborted && version === current.current && getAccessToken() === token) setState({ status: 'success', data: { cart, addresses } })
    }).catch((error: unknown) => {
      if (!controller.signal.aborted && version === current.current && getAccessToken() === token) setState({ status: 'error', message: toApiError(error).message })
    })
    void refresh()
    return () => controller.abort()
  }, [attempt, token, refresh])
  function reload() { setState({ status: 'loading' }); setAttempt((value) => value + 1) }
  return <section className="space-y-8"><div className="flex flex-wrap items-center justify-between gap-4"><h1 className="font-brand text-4xl">Thanh toán</h1><Button variant="secondary" disabled={busy || submitting || state.status === 'loading'} onClick={reload}>Kiểm tra lại giỏ và địa chỉ</Button></div>
    {state.status === 'loading' && <LoadingState message="Đang kiểm tra giỏ hàng và địa chỉ…" />}
    {state.status === 'error' && <ErrorState message={state.message} onRetry={reload} />}
    {state.status === 'success' && <Review key={attempt} data={state.data} submitting={submitting} submit={submit} changed={(data) => { setState({ status: 'success', data }); setAttempt((value) => value + 1) }} />}
  </section>
}
export function CheckoutPage() {
  const { state } = useAuth()
  const token = getAccessToken()
  if (state.status !== 'authenticated' || state.user.role !== 'CUSTOMER') return null
  return <CheckoutSubmission key={`${state.user.id}:${token}`} userId={state.user.id} token={token} Content={Checkout} />
}


