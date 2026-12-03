import type { Order } from '../../types/order'
import { orderStatusLabels, formatOrderTime } from '../../utils/order-display'
const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' })
export function OrderSnapshot({ order, currentUserId }: { order: Order; currentUserId: number }) {
  return <>
      <dl className="grid gap-3 sm:grid-cols-2"><div><dt>Ngày đặt</dt><dd>{formatOrderTime(order.createdAt)}</dd></div><div><dt>Trạng thái đơn</dt><dd>{orderStatusLabels[order.orderStatus] ?? order.orderStatus}</dd></div><div><dt>Phương thức thanh toán</dt><dd>{order.paymentMethod === 'COD' ? 'Thanh toán khi nhận hàng (COD)' : order.paymentMethod}</dd></div><div><dt>Trạng thái thanh toán</dt><dd>{order.paymentStatus === 'PAID' ? 'Đã thanh toán' : 'Chưa thanh toán'}</dd></div></dl>
      <div className="grid items-start gap-7 lg:grid-cols-2"><div className="space-y-4 border border-stone-200 bg-white p-5"><h2 className="text-2xl">Thông tin nhận hàng</h2><p className="break-words">{order.receiverName}</p><p>{order.receiverPhone}</p><p className="whitespace-pre-wrap break-words">{order.shippingAddress}</p>{order.note && <p className="whitespace-pre-wrap break-words">Ghi chú: {order.note}</p>}</div>
      <div className="space-y-4 border border-stone-200 bg-white p-5"><h2 className="text-2xl">Thanh toán</h2><dl className="space-y-3"><div className="flex justify-between gap-3"><dt>Tiền hàng</dt><dd>{money.format(order.totalItemAmount)}</dd></div><div className="flex justify-between gap-3"><dt>Phí vận chuyển</dt><dd>{money.format(order.shippingFee)}</dd></div><div className="flex justify-between gap-3 border-t pt-3 font-medium"><dt>Tổng thanh toán</dt><dd>{money.format(order.totalAmount)}</dd></div></dl></div></div>
      <h2 className="text-2xl">Sản phẩm đã đặt</h2><ul className="space-y-4">{order.items.map(item => <li key={item.id} className="space-y-2 border border-stone-200 bg-white p-5"><h3 className="break-words text-xl font-medium">{item.productName}</h3><p className="break-words">{[item.sku, item.color, item.size, item.material].filter(Boolean).join(' · ')}</p><p>Số lượng: {item.quantity}</p><p>Đơn giá: {money.format(item.unitPrice)}</p><p>Thành tiền: {money.format(item.subtotal)}</p></li>)}</ul>
<div><p>Hạn chờ xác nhận: {formatOrderTime(order.expiresAt)}</p>{order.orderStatus === 'PENDING' && <p className="text-sm text-stone-600">Trạng thái sẽ cập nhật theo kết quả xử lý từ hệ thống.</p>}</div>
    <div className="space-y-4"><h2 className="text-2xl">Lịch sử xử lý</h2>{order.history.length === 0 ? <p>Chưa có lịch sử xử lý.</p> : <ol className="space-y-4">{order.history.map(event => <li key={event.id} className="space-y-2 border-l-2 border-stone-300 pl-4">
      <p>{formatOrderTime(event.createdAt)}</p><p>{event.fromStatus ? `${orderStatusLabels[event.fromStatus]} → ` : ''}{orderStatusLabels[event.toStatus]}</p>
      <p>Tác nhân: {event.actorType === 'SYSTEM' ? 'Hệ thống' : event.changedBy === currentUserId ? 'Bạn' : event.changedBy !== null ? `Người dùng #${event.changedBy}` : 'Người dùng'}</p>
      {event.reason && <p className="whitespace-pre-wrap break-words">Lý do: {event.reason}</p>}
    </li>)}</ol>}</div>
</>
}

