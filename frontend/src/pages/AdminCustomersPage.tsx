import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { getCustomers, getCustomer, setCustomerStatus } from '../api/customers'
import type { Customer, CustomerDetail, CustomerQuery } from '../types/customers'
import type { PagedResponse } from '../types/api'
import { useAuth } from '../contexts/useAuth'
import { getAccessToken } from '../utils/token-storage'
import { toApiError } from '../utils/api-error'
import { formatOrderTime, orderStatusLabels } from '../utils/order-display'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { Pagination } from '../components/ui/Pagination'
import { Modal } from '../components/ui/Modal'
import { LoadingState, EmptyState, ErrorState } from '../components/ui/DataState'

export function AdminCustomersPage() {
  const [query, setQuery] = useState<CustomerQuery>({ page: 0, size: 20 })
  const [data, setData] = useState<PagedResponse<Customer> | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    void Promise.resolve().then(() => { if (!controller.signal.aborted) { setLoading(true); setError('') } })
    getCustomers(query, controller.signal).then((result) => { if (!controller.signal.aborted) setData(result) }).catch((e) => { if (!controller.signal.aborted) setError(toApiError(e).message) }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [query, retry])
  return <section className="space-y-6">
    <h1 className="text-3xl font-medium">Khách hàng</h1>
    <form className="flex flex-wrap items-end gap-4" onSubmit={(e) => { e.preventDefault(); const form = new FormData(e.currentTarget); setQuery({ page: 0, size: 20, keyword: String(form.get('keyword') ?? '').trim() || undefined }) }}>
      <Input label="Tìm tên, email hoặc số điện thoại" name="keyword" />
      <Button type="submit">Tìm kiếm</Button><Button variant="secondary" disabled={loading} onClick={() => setRetry((n) => n + 1)}>Tải lại</Button>
    </form>
    {error && <ErrorState message={error} onRetry={() => setRetry((n) => n + 1)} />}
    {loading ? <LoadingState /> : !error && data && <>
      {!data.items.length ? <EmptyState message="Không có khách hàng phù hợp." /> : <div className="overflow-x-auto"><table className="w-full min-w-[750px] bg-white text-left"><thead><tr>{['Khách hàng', 'Email', 'Số điện thoại', 'Trạng thái', 'Ngày tạo', 'Hồ sơ'].map((label) => <th key={label} className="border-b p-3">{label}</th>)}</tr></thead><tbody>{data.items.map((customer) => <tr key={customer.id}>
        <td className="border-b p-3">{customer.fullName}</td><td className="border-b p-3">{customer.email}</td><td className="border-b p-3">{customer.phone || 'Chưa có'}</td><td className="border-b p-3">{customer.isActive ? 'Đang hoạt động' : 'Đã khóa'}</td><td className="border-b p-3">{formatOrderTime(customer.createdAt)}</td><td className="border-b p-3"><Link className="underline" to={`/admin/customers/${customer.id}`}>Xem hồ sơ</Link></td>
      </tr>)}</tbody></table></div>}
      <Pagination page={query.page ?? 0} totalPages={data.totalPages} onPageChange={(page) => setQuery((q) => ({ ...q, page }))} />
    </>}
  </section>
}

export function AdminCustomerDetailPage() {
  const { id = '' } = useParams()
  const { state } = useAuth()
  const token = getAccessToken()
  if (state.status !== 'authenticated') return null
  return <CustomerProfile key={`${state.user.id}:${token}:${id}`} id={id} admin={state.user.role === 'ADMIN'} token={token} />
}
function CustomerProfile({ id, admin, token }: { id: string; admin: boolean; token: string | null }) {
  const customerId = Number(id)
  const [data, setData] = useState<CustomerDetail | null>(null)
  const [page, setPage] = useState(0)
  const [retry, setRetry] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [confirm, setConfirm] = useState<boolean | null>(null)
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)
  const [unverified, setUnverified] = useState(false)
  const active = useRef(true), locked = useRef(false)
  const readRequest = useRef<AbortController | null>(null)
  useEffect(() => { active.current = true; return () => { active.current = false } }, [])
  useEffect(() => {
    const controller = new AbortController(); readRequest.current = controller
    void Promise.resolve().then(() => { if (!controller.signal.aborted) { setLoading(true); setError('') } })
    async function load() {
      if (!Number.isSafeInteger(customerId) || customerId <= 0) throw new Error('ID khách hàng không hợp lệ.')
      const result = await getCustomer(customerId, { page, size: 20 }, controller.signal)
      if (!controller.signal.aborted && getAccessToken() === token) { setData(result); setUnverified(false) }
    }
    load().catch((e) => { if (!controller.signal.aborted && getAccessToken() === token) { setData(null); setError(e instanceof Error ? e.message : toApiError(e).message) } }).finally(() => { if (!controller.signal.aborted && getAccessToken() === token) setLoading(false) })
    return () => controller.abort()
  }, [customerId, page, retry, token])
  async function changeStatus() {
    if (!admin || confirm === null || locked.current || !data || unverified || getAccessToken() !== token) return
    const target = confirm
    locked.current = true; setBusy(true); setFormError(''); setMessage(''); readRequest.current?.abort()
    try {
      await setCustomerStatus(customerId, { isActive: target })
      if (!active.current || getAccessToken() !== token) return
      setConfirm(null); setUnverified(true); setLoading(true)
      setMessage(target ? 'Đã mở khóa khách hàng. Đang đọc lại hồ sơ.' : 'Đã khóa khách hàng. Đang đọc lại hồ sơ.')
      setRetry((n) => n + 1)
    } catch (e) {
      if (!active.current || getAccessToken() !== token) return
      const failure = toApiError(e)
      if (failure.status === undefined || failure.status >= 500) {
        setConfirm(null); setUnverified(true); setLoading(true)
        setMessage('Chưa xác định kết quả khóa/mở. Đang đọc lại hồ sơ để xác minh, không tự gửi lại thao tác.')
        setRetry((n) => n + 1)
      } else {
        setFormError([failure.message, ...Object.values(failure.fieldErrors)].join(' '))
      }
    } finally { locked.current = false; if (active.current && getAccessToken() === token) setBusy(false) }
  }
  return <section className="space-y-6">
    <Link to="/admin/customers" className="underline">Về danh sách khách hàng</Link><h1 className="text-3xl font-medium">Hồ sơ khách hàng</h1>
    {message && <p role="status">{message}</p>}
    {unverified && !loading && <p role="alert">Cần tải lại hồ sơ thành công trước khi đổi trạng thái tiếp.</p>}
    {error && <ErrorState message={error} onRetry={busy ? undefined : () => setRetry((n) => n + 1)} />}
    {loading ? <LoadingState /> : data && <>
      <div className="space-y-4 border border-stone-300 bg-white p-5"><dl className="grid gap-4 sm:grid-cols-2">{Object.entries({ 'Họ tên': data.profile.fullName, Email: data.profile.email, 'Số điện thoại': data.profile.phone || 'Chưa có', 'Trạng thái': data.profile.isActive ? 'Đang hoạt động' : 'Đã khóa', 'Ngày tạo': formatOrderTime(data.profile.createdAt), 'Cập nhật': formatOrderTime(data.profile.updatedAt) }).map(([label, value]) => <div key={label}><dt className="font-medium">{label}</dt><dd>{value}</dd></div>)}</dl>
        {admin && <Button variant="secondary" disabled={busy || unverified} onClick={() => { setConfirm(!data.profile.isActive); setFormError('') }}>{data.profile.isActive ? 'Khóa khách hàng' : 'Mở khóa khách hàng'}</Button>}
      </div>
      <section className="space-y-4"><h2 className="text-2xl">Địa chỉ</h2>{!data.addresses.length ? <EmptyState message="Khách hàng chưa có địa chỉ đã lưu." /> : <div className="grid gap-4 md:grid-cols-2">{data.addresses.map((address) => <div key={address.id} className="space-y-2 border border-stone-300 bg-white p-5"><p className="font-medium">{address.receiverName}{address.isDefault ? ' · Mặc định' : ''}</p><p>{address.receiverPhone}</p><p>{[address.streetAddress, address.ward, address.district, address.province].join(', ')}</p></div>)}</div>}</section>
      <section className="space-y-4"><h2 className="text-2xl">Lịch sử mua hàng</h2>{!data.orders.items.length ? <EmptyState message="Khách hàng chưa có đơn hàng trên trang này." /> : <div className="overflow-x-auto"><table className="w-full min-w-[650px] bg-white text-left"><thead><tr>{['Mã đơn', 'Ngày đặt', 'Trạng thái', 'Tổng tiền', 'Chi tiết'].map((label) => <th key={label} className="border-b p-3">{label}</th>)}</tr></thead><tbody>{data.orders.items.map((order) => <tr key={order.id}><td className="border-b p-3">{order.orderCode}</td><td className="border-b p-3">{formatOrderTime(order.createdAt)}</td><td className="border-b p-3">{orderStatusLabels[order.orderStatus]}</td><td className="border-b p-3">{new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(order.totalAmount)}</td><td className="border-b p-3"><Link className="underline" to={`/admin/orders/${encodeURIComponent(order.orderCode)}`}>Xem đơn</Link></td></tr>)}</tbody></table></div>}
        <Pagination page={page} totalPages={data.orders.totalPages} disabled={busy} onPageChange={setPage} />
      </section>
      <Button variant="secondary" disabled={busy} onClick={() => setRetry((n) => n + 1)}>Tải lại hồ sơ</Button>
    </>}
    <Modal open={confirm !== null} title={confirm ? 'Xác nhận mở khóa khách hàng' : 'Xác nhận khóa khách hàng'} dismissible={!busy} onClose={() => setConfirm(null)}>
      <div className="space-y-4"><p>{confirm ? 'Mở khóa' : 'Khóa'} tài khoản {data?.profile.fullName} ({data?.profile.email})?</p>
        {!confirm && <p>Tài khoản bị khóa sẽ bị từ chối ở request tiếp theo.</p>}
        {formError && <ErrorState message={formError} />}
        <Button loading={busy} onClick={() => void changeStatus()}>Xác nhận</Button>
      </div>
    </Modal>
  </section>
}
