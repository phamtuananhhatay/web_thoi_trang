import { createContext, useContext } from 'react'
import { isCancel } from 'axios'
import type { AddManyInputItem, AddManyItemEntry, AddManyOutcomeStatus, AddManyResult, Cart } from '../types/cart'
import { ApiError, toApiError } from '../utils/api-error'

export type CartState = { status: 'loading' } | { status: 'error'; message: string } | { status: 'success'; cart: Cart }

export interface CartContextValue {
  state: CartState
  busy: boolean
  refresh: () => Promise<void>
  add: (variantId: number, quantity: number) => Promise<void>
  addMany: (items: readonly AddManyInputItem[]) => Promise<AddManyResult>
  update: (itemId: number, quantity: number) => Promise<void>
  remove: (itemId: number) => Promise<void>
}

export const CartContext = createContext<CartContextValue | undefined>(undefined)

export function useCart() {
  const context = useContext(CartContext)
  if (!context) throw new Error('useCart cần CartProvider.')
  return context
}

export function normalizeAndValidateBatchItems(
  rawItems: readonly AddManyInputItem[],
  currentCart: Cart,
): AddManyItemEntry[] {
  if (!rawItems.length) {
    throw new ApiError('Chưa có sản phẩm nào để thêm vào giỏ hàng.')
  }

  const mergedMap = new Map<number, AddManyItemEntry>()
  for (const raw of rawItems) {
    const qty = raw.quantity ?? 1
    if (
      !Number.isSafeInteger(raw.variantId) ||
      raw.variantId <= 0 ||
      !Number.isInteger(qty) ||
      qty < 1 ||
      qty > 20
    ) {
      throw new ApiError('Danh sách phiên bản (SKU) cần thêm vào giỏ không hợp lệ.')
    }
    const label = raw.label?.trim() || undefined
    const existing = mergedMap.get(raw.variantId)
    if (existing) {
      existing.quantity += qty
      if (!existing.label && label) existing.label = label
    } else {
      mergedMap.set(raw.variantId, { variantId: raw.variantId, quantity: qty, label })
    }
  }

  const merged = [...mergedMap.values()]
  for (const entry of merged) {
    const inCartQty = currentCart.items.find((item) => item.variantId === entry.variantId)?.quantity ?? 0
    if (entry.quantity > 20 || inCartQty + entry.quantity > 20) {
      const displayName = entry.label ?? `SKU #${entry.variantId}`
      throw new ApiError(
        `Tổng số lượng của ${displayName} trong giỏ không được vượt quá 20 (hiện có ${inCartQty}).`,
      )
    }
  }

  return merged
}

export interface ExecuteSequentialBatchParams {
  merged: readonly AddManyItemEntry[]
  initialCart: Cart
  expectedToken: string | null
  isValidSession: () => boolean
  sendAdd: (entry: AddManyItemEntry, expectedToken: string | null) => Promise<Cart>
  fetchFreshCart: (expectedToken: string | null) => Promise<Cart>
  onCartUpdated: (cart: Cart) => void
  onCartSyncFailed: () => void
}

export async function executeSequentialBatch({
  merged,
  initialCart,
  expectedToken,
  isValidSession,
  sendAdd,
  fetchFreshCart,
  onCartUpdated,
  onCartSyncFailed,
}: ExecuteSequentialBatchParams): Promise<AddManyResult> {
  const confirmed: AddManyItemEntry[] = []
  let latestCart: Cart = initialCart
  let failed: AddManyResult['failed'] = null
  let uncertain: AddManyResult['uncertain'] = null
  let notSent: AddManyItemEntry[] = []
  let abortedSession = false
  let cartSynced = true

  for (let index = 0; index < merged.length; index += 1) {
    const entry = merged[index]
    if (!isValidSession()) {
      abortedSession = true
      notSent = merged.slice(index)
      break
    }
    try {
      const updatedCart = await sendAdd(entry, expectedToken)
      confirmed.push(entry)
      latestCart = updatedCart
      if (isValidSession()) {
        onCartUpdated(updatedCart)
      }
    } catch (requestError: unknown) {
      if (isCancel(requestError)) {
        abortedSession = true
        notSent = merged.slice(index)
        break
      }
      notSent = merged.slice(index + 1)
      const apiError = toApiError(requestError)
      if (apiError.status !== undefined) {
        failed = { ...entry, message: apiError.message, status: apiError.status }
      } else {
        uncertain = {
          ...entry,
          message:
            'Mất phản hồi kết nối khi gửi yêu cầu cho món này; chưa thể xác nhận máy chủ đã ghi nhận hay chưa.',
        }
      }
      break
    }
  }

  if (failed || uncertain) {
    if (isValidSession()) {
      try {
        const refreshedCart = await fetchFreshCart(expectedToken)
        if (isValidSession()) {
          onCartUpdated(refreshedCart)
          cartSynced = true
        }
      } catch {
        cartSynced = false
        if (isValidSession()) {
          onCartSyncFailed()
        }
      }
    }
  } else if (!abortedSession && isValidSession()) {
    onCartUpdated(latestCart)
  }

  const status: AddManyOutcomeStatus = abortedSession
    ? 'aborted_session'
    : uncertain
      ? 'uncertain'
      : failed
        ? 'partial_error'
        : 'all_succeeded'

  return {
    status,
    confirmed,
    failed,
    uncertain,
    notSent,
    cartSynced,
  }
}
