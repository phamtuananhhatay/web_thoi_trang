import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { CanceledError } from 'axios'
import { getCart, addCartItem, updateCartItem, deleteCartItem } from '../api/cart'
import type { AddManyInputItem, AddManyResult, Cart } from '../types/cart'
import { ApiError, toApiError } from '../utils/api-error'
import { getAccessToken } from '../utils/token-storage'
import { useAuth } from './useAuth'
import { CartContext, executeSequentialBatch, normalizeAndValidateBatchItems } from './CartContext'
import type { CartState } from './CartContext'
import { loadCheckoutAttempt } from '../utils/checkout-attempt'

function CustomerCart({ children, token, userId }: { children: ReactNode; token: string | null; userId: number }) {
  const [state, setState] = useState<CartState>({ status: 'loading' })
  const [busy, setBusy] = useState(false)
  const alive = useRef(false)
  const locked = useRef(false)
  const version = useRef(0)
  const pending = useRef<AbortController | null>(null)
  const valid = useCallback(() => alive.current && getAccessToken() === token, [token])
  const cancel = useCallback(() => { alive.current = false; ++version.current; pending.current?.abort() }, [])
  const refresh = useCallback(async () => {
    if (locked.current || !valid()) return
    const sequence = ++version.current
    pending.current?.abort()
    const controller = new AbortController()
    pending.current = controller
    try {
      const cart = await getCart(controller.signal, token)
      if (valid() && sequence === version.current) setState({ status: 'success', cart })
    } catch (error) {
      if (!controller.signal.aborted && valid() && sequence === version.current) setState({ status: 'error', message: toApiError(error).message })
    }
  }, [valid, token])
  useEffect(() => {
    alive.current = true
    void Promise.resolve().then(refresh)
    const focus = () => { void refresh() }
    window.addEventListener('focus', focus)
    return () => { cancel(); window.removeEventListener('focus', focus) }
  }, [refresh, cancel])
  async function mutate(operation: () => Promise<Cart>) {
    if (!valid()) throw new CanceledError()
    const checkoutAttempt = loadCheckoutAttempt(userId)
    if (checkoutAttempt && !checkoutAttempt.orderCode) throw new ApiError('Có lượt đặt hàng chưa xác nhận kết quả. Vui lòng quay lại thanh toán và kiểm tra lượt đó trước.')
    if (locked.current) throw new ApiError('Giỏ hàng đang cập nhật. Vui lòng đợi.')
    locked.current = true
    setBusy(true)
    ++version.current
    pending.current?.abort()
    try {
      const cart = await operation()
      if (!valid()) throw new CanceledError()
      setState({ status: 'success', cart })
    } catch (error) {
      if (valid()) {
        // Đọc lại sau xung đột hoặc mất phản hồi; không tự phát lại thao tác ghi.
        try {
          const cart = await getCart(undefined, token)
          if (valid()) setState({ status: 'success', cart })
        } catch {
          if (valid()) setState({ status: 'error', message: 'Chưa xác nhận được giỏ sau thao tác. Hãy tải lại giỏ để kiểm tra trước khi tiếp tục.' })
        }
      }
      throw error
    } finally {
      locked.current = false
      if (valid()) setBusy(false)
    }
  }

  async function addMany(rawItems: readonly AddManyInputItem[]): Promise<AddManyResult> {
    // Chụp danh sách ngay tại thời điểm gọi để thay đổi UI sau đó không ảnh hưởng batch.
    const snapshot = rawItems.map((item) => ({ ...item }))

    if (!valid()) throw new CanceledError()
    const checkoutAttempt = loadCheckoutAttempt(userId)
    if (checkoutAttempt && !checkoutAttempt.orderCode) {
      throw new ApiError(
        'Có lượt đặt hàng chưa xác nhận kết quả. Vui lòng quay lại thanh toán và kiểm tra lượt đó trước.',
      )
    }
    if (locked.current) {
      throw new ApiError('Giỏ hàng đang cập nhật. Vui lòng đợi.')
    }
    if (state.status === 'loading') {
      throw new ApiError('Giỏ hàng đang tải dữ liệu. Vui lòng đợi trong giây lát rồi thử lại.')
    }
    if (state.status === 'error') {
      throw new ApiError(
        'Chưa xác nhận được trạng thái giỏ hàng hiện tại. Hãy tải lại giỏ hàng trước khi thêm mới.',
      )
    }

    const merged = normalizeAndValidateBatchItems(snapshot, state.cart)

    locked.current = true
    setBusy(true)
    ++version.current
    pending.current?.abort()

    try {
      return await executeSequentialBatch({
        merged,
        initialCart: state.cart,
        expectedToken: token,
        isValidSession: valid,
        sendAdd: (entry, tok) =>
          addCartItem({ variantId: entry.variantId, quantity: entry.quantity }, { expectedToken: tok }),
        fetchFreshCart: (tok) => getCart(undefined, tok),
        onCartUpdated: (cart) => setState({ status: 'success', cart }),
        onCartSyncFailed: () =>
          setState({
            status: 'error',
            message:
              'Chưa xác nhận được giỏ sau thao tác. Hãy tải lại giỏ để kiểm tra trước khi tiếp tục.',
          }),
      })
    } finally {
      locked.current = false
      if (valid()) setBusy(false)
    }
  }

  const add = (variantId: number, quantity: number) => mutate(() => addCartItem({ variantId, quantity }, { expectedToken: token }))
  const update = (itemId: number, quantity: number) => mutate(() => updateCartItem(itemId, quantity))
  const remove = (itemId: number) => mutate(async () => { await deleteCartItem(itemId); return getCart(undefined, token) })
  return <CartContext.Provider value={{ state, busy, refresh, add, addMany, update, remove }}>{children}</CartContext.Provider>
}
export function CartProvider({ children }: { children: ReactNode }) {
  const { state } = useAuth()
  const token = getAccessToken()
  if (state.status === 'authenticated' && state.user.role === 'CUSTOMER') {
    return <CustomerCart key={`${state.user.id}:${token}`} token={token} userId={state.user.id}>{children}</CustomerCart>
  }
  const denied = async () => { throw new ApiError('Vui lòng đăng nhập bằng tài khoản khách hàng.') }
  return <CartContext.Provider value={{ state: { status: 'loading' }, busy: false, refresh: async () => {}, add: denied, addMany: denied, update: denied, remove: denied }}>{children}</CartContext.Provider>
}
