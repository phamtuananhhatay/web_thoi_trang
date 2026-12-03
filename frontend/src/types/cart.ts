export interface CartItem {
  id: number
  variantId: number
  productName: string
  sku: string
  color: string | null
  size: string | null
  material: string | null
  quantity: number
  unitPrice: number
  referenceUnitPrice: number
  lineSubtotal: number
  availableStock: number
  inStock: boolean
  inactive: boolean
  priceChanged: boolean
}

export interface Cart {
  items: CartItem[]
  subtotal: number
  shippingFee: number
  total: number
  canCheckout: boolean
}

export interface AddCartItem {
  variantId: number
  quantity: number
}

export interface AddManyInputItem {
  variantId: number
  quantity?: number
  label?: string
}

export interface AddManyItemEntry {
  variantId: number
  quantity: number
  label?: string
}

export type AddManyOutcomeStatus =
  | 'all_succeeded'
  | 'partial_error'
  | 'uncertain'
  | 'aborted_session'

export interface AddManyResult {
  status: AddManyOutcomeStatus
  confirmed: AddManyItemEntry[]
  failed: (AddManyItemEntry & { message: string; status?: number }) | null
  uncertain: (AddManyItemEntry & { message: string }) | null
  notSent: AddManyItemEntry[]
  cartSynced: boolean
}
