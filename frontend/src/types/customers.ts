import type { Address } from './address'
import type { PagedResponse } from './api'
import type { Order } from './order'

export interface Customer {
  id: number
  fullName: string
  email: string
  phone: string | null
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface CustomerDetail {
  profile: Customer
  addresses: Address[]
  orders: PagedResponse<Order>
}

export interface CustomerQuery {
  keyword?: string
  page?: number
  size?: number
}

export interface CustomerOrdersQuery {
  page?: number
  size?: number
}

export interface CustomerStatusRequest {
  isActive: boolean
}
