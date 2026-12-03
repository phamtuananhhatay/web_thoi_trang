import type { OrderStatus } from './order'
export interface Period { from: string; to: string; timezone: string }
export interface RevenuePoint { period: string; revenue: number; deliveredOrders: number }
export interface Revenue { period: Period; groupBy: 'day' | 'month'; totalRevenue: number; totalDeliveredOrders: number; points: RevenuePoint[] }
export interface StatusCount { status: OrderStatus; count: number; percentage: number }
export interface OrderSummary { period: Period | null; basis: string; totalOrders: number; statuses: StatusCount[] }
export interface TopRow { variantId: number; sku: string; productName: string; color: string | null; size: string; material: string | null; quantity: number }
export interface TopSelling { period: Period; items: TopRow[] }
