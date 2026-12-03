import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { isCancel } from 'axios'
import { useCart } from '../contexts/CartContext'
import type { CartItem } from '../types/cart'
import { toApiError } from '../utils/api-error'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { LoadingState, EmptyState, ErrorState } from '../components/ui/DataState'
const currency = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' })

function CartLine({ item, onResult }: { item: CartItem; onResult: (message: string, success: boolean) => void }) {
  const { busy, update, remove } = useCart()
  const [quantity, setQuantity] = useState(String(item.quantity))
  const sending = useRef(false)
  const amount = Number(quantity)
  const valid = /^\d+$/.test(quantity) && Number.isInteger(amount) && amount >= 1 && amount <= 20
  const unavailable = item.inactive || item.availableStock <= 0
  async function submit(action: 'update' | 'remove') {
    if (busy || sending.current || (action === 'update' && (!valid || unavailable))) return
    sending.current = true
    onResult('', false)
    try {
      if (action === 'remove') await remove(item.id)
      else await update(item.id, amount)
      // Page guards session/unmount; a successful removal unmounts this line.
      onResult(action === 'remove' ? 'Đã xóa sản phẩm khỏi giỏ.' : 'Đã cập nhật số lượng và giá hiện tại.', true)
    } catch (failure) {
      if (!isCancel(failure)) {
        const error = toApiError(failure)
        onResult(error.status ? error.message : 'Chưa xác nhận được kết quả. Hãy kiểm tra giỏ trước khi thao tác lại.', false)
      }
    } finally { sending.current = false }
  }
  return <li className="space-y-4 border border-stone-200 bg-white p-5" aria-label={`Sản phẩm ${item.sku}`}>
    <h2 className="break-words text-xl font-medium">{item.productName}</h2>
    <p className="break-words text-sm text-stone-600">{item.sku}{[item.color, item.size, item.material].filter(Boolean).map((value, index) => <span key={index}> · {value}</span>)}</p>
    <p>Đơn giá: {currency.format(item.unitPrice)}</p>
    <p>Thành tiền: {currency.format(item.lineSubtotal)}</p>
    <div className="space-y-2 text-red-800" role={item.inactive || !item.inStock || item.quantity > item.availableStock || item.priceChanged ? 'alert' : undefined}>
      {item.inactive && <p>Sản phẩm đã ngừng bán. Vui lòng xóa khỏi giỏ.</p>}
      {item.availableStock <= 0 && !item.inactive && <p>Sản phẩm đã hết hàng. Bạn có thể xóa khỏi giỏ.</p>}
      {!item.inactive && item.availableStock > 0 && (!item.inStock || item.quantity > item.availableStock) && <p>Không đủ tồn kho cho số lượng đã chọn. Hiện có thể mua {item.availableStock} sản phẩm.</p>}
      {item.priceChanged && <p>Giá đã thay đổi từ {currency.format(item.referenceUnitPrice)} sang {currency.format(item.unitPrice)}. Nhấn cập nhật để xác nhận giá hiện tại.</p>}
    </div>
    <div className="flex flex-wrap items-end gap-3">
      <Input label={`Số lượng ${item.sku}`} type="number" min="1" max="20" step="1" value={quantity} disabled={busy || unavailable} onChange={(event) => setQuantity(event.target.value)} error={!valid ? 'Nhập số nguyên từ 1 đến 20.' : undefined} />
      <Button disabled={busy || unavailable || !valid || (amount === item.quantity && !item.priceChanged)} onClick={() => { void submit('update') }}>Cập nhật</Button>
      <Button variant="secondary" disabled={busy} onClick={() => { void submit('remove') }}>Xóa</Button>
    </div>
  </li>
}

export function CartPage() {
  const navigate = useNavigate()
  const { state, busy, refresh } = useCart()
  const [message, setMessage] = useState('')
  const [success, setSuccess] = useState(false)
  const alive = useRef(false)
  useEffect(() => { alive.current = true; void Promise.resolve().then(refresh); return () => { alive.current = false } }, [refresh])
  function result(text: string, ok: boolean) { if (alive.current) { setMessage(text); setSuccess(ok) } }
  return <section className="space-y-8">
    <div className="flex flex-wrap items-center justify-between gap-4"><h1 className="font-brand text-4xl">Giỏ hàng của bạn</h1><Button variant="secondary" disabled={busy} onClick={() => { void refresh() }}>Tải lại giỏ</Button></div>
    <Link to="/shop" className="inline-block underline">Tiếp tục mua sắm</Link>
    {message && <p role={success ? 'status' : 'alert'} className={success ? 'text-green-800' : 'text-red-800'}>{message}</p>}
    {busy && <LoadingState message="Đang cập nhật giỏ hàng…" />}
    {state.status === 'loading' && <LoadingState />}
    {state.status === 'error' && <ErrorState message={state.message} onRetry={() => { void refresh() }} />}
    {state.status === 'success' && (state.cart.items.length === 0 ? <EmptyState message="Giỏ hàng của bạn đang trống." /> : <div className="grid items-start gap-8 lg:grid-cols-[2fr_1fr]">
      <ul className="space-y-4" aria-label="Sản phẩm trong giỏ">{state.cart.items.map((item) => <CartLine key={`${item.id}:${item.quantity}:${item.unitPrice}:${item.referenceUnitPrice}:${item.availableStock}:${item.inactive}:${item.inStock}`} item={item} onResult={result} />)}</ul>
      <aside className="space-y-4 border border-stone-200 bg-white p-5" aria-label="Tổng giỏ hàng">
        <h2 className="text-2xl">Tổng giỏ hàng</h2>
        <dl className="space-y-3"><div className="flex justify-between gap-4"><dt>Tiền hàng</dt><dd>{currency.format(state.cart.subtotal)}</dd></div><div className="flex justify-between gap-4"><dt>Phí vận chuyển</dt><dd>{currency.format(state.cart.shippingFee)}</dd></div><div className="flex justify-between gap-4 border-t border-stone-200 pt-3 font-medium"><dt>Tổng thanh toán</dt><dd>{currency.format(state.cart.total)}</dd></div></dl>
        {!state.cart.canCheckout ? <p role="alert" className="text-red-800">Giỏ hàng chưa đủ điều kiện thanh toán. Vui lòng xử lý các sản phẩm được cảnh báo.</p> : <p>Giỏ hàng đủ điều kiện thanh toán.</p>}
        <Button disabled={busy || !state.cart.canCheckout} onClick={() => navigate('/checkout')}>Tiến hành thanh toán</Button>
      </aside>
    </div>)}
  </section>
}
