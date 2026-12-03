import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { ShoppingBag } from 'lucide-react'
import { useAuth } from '../../contexts/useAuth'
import { useCart } from '../../contexts/CartContext'
import { Button } from '../ui/Button'
import { Modal } from '../ui/Modal'
import { LoadingState, EmptyState, ErrorState } from '../ui/DataState'
const currency = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' })
function CustomerCartPreview() {
  const [open, setOpen] = useState(false)
  const { state, refresh, busy } = useCart()
  const count = state.status === 'success' ? state.cart.items.reduce((sum, item) => sum + item.quantity, 0) : undefined
  return <>
    <Button variant="ghost" aria-label={count === undefined ? 'Giỏ hàng' : `Giỏ hàng, ${count} sản phẩm`} onClick={() => { void refresh(); setOpen(true) }}>
      <ShoppingBag size={20} aria-hidden="true" />{count !== undefined && <span className="text-sm">{count}</span>}
    </Button>
    <Modal open={open} onClose={() => setOpen(false)} title="Giỏ hàng của bạn">
      {busy && <LoadingState message="Đang cập nhật giỏ…" />}
      {state.status === 'loading' && <LoadingState />}
      {state.status === 'error' && <ErrorState message={state.message} onRetry={() => { void refresh() }} />}
      {state.status === 'success' && <>
        {state.cart.items.length === 0 ? <EmptyState message="Giỏ hàng của bạn đang trống." /> : <ul className="divide-y divide-stone-200">{state.cart.items.map((item) => <li key={item.id} className="space-y-1 py-3"><p className="font-medium">{item.productName}</p><p className="break-words text-sm text-stone-600">{item.sku} · Số lượng {item.quantity}</p></li>)}</ul>}
        <p className="mt-5 border-t border-stone-200 pt-4 font-medium">Tổng thanh toán {currency.format(state.cart.total)}</p>
      </>}
      <Link to="/cart" className="button button-primary mt-5" onClick={() => setOpen(false)}>Xem giỏ hàng</Link>
    </Modal>
  </>
}
export function CartPreview() {
  const { state } = useAuth()
  const location = useLocation()
  if (state.status === 'guest') {
    const params = new URLSearchParams({ returnTo: `${location.pathname}${location.search}${location.hash}` })
    return <Link to={`/login?${params}`} className="inline-flex min-h-11 items-center px-3" aria-label="Đăng nhập để xem giỏ hàng"><ShoppingBag size={20} aria-hidden="true" /></Link>
  }
  if (state.status !== 'authenticated' || state.user.role !== 'CUSTOMER') return null
  return <CustomerCartPreview key={state.user.id} />
}
