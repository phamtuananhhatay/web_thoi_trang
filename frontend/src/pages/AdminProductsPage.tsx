import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useAuth } from '../contexts/useAuth'
import { getAdminProducts, getAdminProduct, createAdminProduct, updateAdminProduct, addAdminVariant, updateAdminVariant, setAdminProductStatus, setAdminVariantStatus } from '../api/admin-catalog'
import { getAdminBrands, getAdminCategories } from '../api/admin-catalog'
import type { AdminProduct, AdminProductDetail, AdminVariant, ProductRequest, VariantRequest } from '../types/admin-catalog'
import type { PagedResponse } from '../types/api'
import type { Brand, Category } from '../types/catalog'
import { toApiError } from '../utils/api-error'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { Pagination } from '../components/ui/Pagination'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/DataState'
import { Modal } from '../components/ui/Modal'
import { ProductImages } from '../components/admin/ProductImages'

const money = (value: number) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value)
const blankVariant: VariantRequest = { sku: '', color: null, size: null, material: null, priceOverride: null }

export function AdminProductsPage() {
  const { state } = useAuth()
  const [page, setPage] = useState(0)
  const [data, setData] = useState<PagedResponse<AdminProduct> | null>(null)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    void Promise.resolve().then(() => { if (!controller.signal.aborted) { setData(null); setError('') } })
    getAdminProducts({ page, size: 20 }, controller.signal).then((result) => { if (!controller.signal.aborted) setData(result) }).catch((e) => { if (!controller.signal.aborted) setError(toApiError(e).message) })
    return () => controller.abort()
  }, [page, retry, state.user?.id])
  return <section className="space-y-6">
    <div className="flex flex-wrap justify-between gap-4"><h1 className="text-3xl font-medium">Sản phẩm</h1>{state.user?.role === 'ADMIN' && <Link className="button" to="/admin/products/new">Tạo sản phẩm</Link>}</div>
    {error ? <ErrorState message={error} onRetry={() => setRetry((n) => n + 1)} /> : !data ? <LoadingState /> : <>
      {!data.items.length ? <EmptyState message="Chưa có sản phẩm trên trang này." /> : <div className="overflow-x-auto"><table className="w-full min-w-[650px] bg-white text-left"><thead><tr>{['Sản phẩm', 'Giá gốc', 'Trạng thái', 'Chi tiết'].map((s) => <th className="border-b p-3" key={s}>{s}</th>)}</tr></thead><tbody>{data.items.map((p) => <tr key={p.id}><td className="border-b p-3">{p.name}<p className="text-sm text-stone-600">{p.slug}</p></td><td className="border-b p-3">{money(p.basePrice)}</td><td className="border-b p-3">{p.isActive ? 'Đang hiện' : 'Đã ẩn'}</td><td className="border-b p-3"><Link className="underline" to={`/admin/products/${p.id}`}>Xem</Link></td></tr>)}</tbody></table></div>}
      <Pagination page={page} totalPages={data.totalPages} onPageChange={setPage} />
    </>}
  </section>
}

function VariantFields({ value, onChange }: { value: VariantRequest; onChange: (value: VariantRequest) => void }) {
  return <div className="grid gap-4 sm:grid-cols-2">
    <Input label="SKU" required maxLength={50} value={value.sku} onChange={(e) => onChange({ ...value, sku: e.target.value })} />
    {(['color', 'size', 'material'] as const).map((key) => <Input key={key} label={{ color: 'Màu', size: 'Kích thước', material: 'Chất liệu' }[key]} maxLength={key === 'size' ? 20 : key === 'color' ? 50 : 100} value={value[key] ?? ''} onChange={(e) => onChange({ ...value, [key]: e.target.value || null })} />)}
    <Input label="Giá ghi đè (để trống dùng giá gốc)" type="number" min="0" max="9999999999999.99" step="0.01" value={value.priceOverride ?? ''} onChange={(e) => onChange({ ...value, priceOverride: e.target.value === '' ? null : Number(e.target.value) })} />
  </div>
}

export function AdminProductPage({ create = false }: { create?: boolean }) {
  const { id } = useParams()
  return <AdminProductEditor key={create ? 'new' : id} create={create} />
}

function AdminProductEditor({ create }: { create: boolean }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const { state } = useAuth()
  const admin = state.user?.role === 'ADMIN'
  const [product, setProduct] = useState<AdminProductDetail | null>(null)
  const [form, setForm] = useState<ProductRequest>({ name: '', slug: '', categoryId: 0, brandId: null, description: null, basePrice: 0 })
  const [categories, setCategories] = useState<Category[]>([])
  const [brands, setBrands] = useState<Brand[]>([])
  const [initialVariants, setInitialVariants] = useState<VariantRequest[]>([{ ...blankVariant }])
  const [variant, setVariant] = useState<VariantRequest | null>(null)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [confirmation, setConfirmation] = useState<{ variant?: AdminVariant; active: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const alive = useRef(true)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    alive.current = true
    return () => { alive.current = false }
  }, [])
  useEffect(() => {
    const controller = new AbortController()
    void Promise.resolve().then(() => { if (!controller.signal.aborted) { setLoading(true); setError(''); setProduct(null) } })
    async function load() {
      if (!create && (!Number.isSafeInteger(Number(id)) || Number(id) <= 0)) throw new Error('ID sản phẩm không hợp lệ.')
      const [detail, cats, bs] = await Promise.all([create ? null : getAdminProduct(Number(id), controller.signal), admin ? getAdminCategories(controller.signal) : [], admin ? getAdminBrands(controller.signal) : []])
      if (controller.signal.aborted) return
      setCategories(cats); setBrands(bs); setProduct(detail)
      if (detail) setForm({ name: detail.name, slug: detail.slug, categoryId: detail.categoryId, brandId: detail.brandId, description: detail.description, basePrice: detail.basePrice })
    }
    load().catch((e) => { if (!controller.signal.aborted) setError(e instanceof Error ? e.message : toApiError(e).message) }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [id, create, admin, retry])
  async function write(action: () => Promise<unknown>, done?: () => void) {
    if (!admin || lock.current) return
    lock.current = true; setBusy(true); setError(''); setMessage('')
    try {
      await action()
      if (!alive.current) return
      done?.()
      setMessage('Đã lưu. Dữ liệu được đọc lại từ máy chủ.'); setRetry((n) => n + 1)
    } catch (e) {
      if (alive.current) {
        const failure = toApiError(e)
        setError([failure.message, ...Object.entries(failure.fieldErrors).map(([key, value]) => `${key}: ${value}`)].join(' '))
      }
    } finally { lock.current = false; if (alive.current) setBusy(false) }
  }
  function saveProduct(e: FormEvent) {
    e.preventDefault()
    void write(async () => {
      if (create) {
        const result = await createAdminProduct({ ...form, variants: initialVariants })
        if (alive.current) navigate(`/admin/products/${result.id}`, { replace: true })
      } else await updateAdminProduct(Number(id), form)
    })
  }
  if (loading) return <LoadingState />
  if (!create && !product) return <ErrorState message={error || 'Không tìm thấy sản phẩm.'} onRetry={() => setRetry((n) => n + 1)} />
  return <section className="space-y-6">
    <Link className="underline" to="/admin/products">Về danh sách sản phẩm</Link>
    <h1 className="text-3xl font-medium">{create ? 'Tạo sản phẩm' : product?.name}</h1>
    {error && <ErrorState message={error} onRetry={busy ? undefined : () => setRetry((n) => n + 1)} />}{message && <p role="status">{message}</p>}
    {!admin ? <dl className="space-y-2 rounded border border-stone-300 bg-white p-5">{Object.entries({ Tên: product?.name, Slug: product?.slug, 'Danh mục ID': product?.categoryId, 'Thương hiệu ID': product?.brandId ?? 'Không có', 'Mô tả': product?.description ?? 'Không có', 'Giá gốc': money(form.basePrice), 'Trạng thái': product?.isActive ? 'Đang hiện' : 'Đã ẩn' }).map(([key, value]) => <div key={key}><dt className="font-medium">{key}</dt><dd>{value}</dd></div>)}</dl> : <form onSubmit={saveProduct} className="space-y-4 border border-stone-300 bg-white p-5">
      <fieldset disabled={busy} className="grid gap-4 sm:grid-cols-2">
        <Input label="Tên sản phẩm" required maxLength={200} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <Input label="Slug" required maxLength={220} pattern="[a-z0-9]+(-[a-z0-9]+)*" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} />
        <label>Danh mục<select className="input mt-2" required value={form.categoryId || ''} onChange={(e) => setForm({ ...form, categoryId: Number(e.target.value) })}><option value="">Chọn danh mục</option>{!categories.some((c) => c.id === form.categoryId) && form.categoryId > 0 && <option value={form.categoryId}>Danh mục #{form.categoryId} (không có trong danh sách công khai)</option>}{categories.map((c) => <option value={c.id} key={c.id}>{c.parentId ? '— ' : ''}{c.name}{c.isActive ? '' : ' (đã ẩn)'}</option>)}</select></label>
        <label>Thương hiệu<select className="input mt-2" value={form.brandId ?? ''} onChange={(e) => setForm({ ...form, brandId: e.target.value ? Number(e.target.value) : null })}><option value="">Không có</option>{form.brandId && !brands.some((b) => b.id === form.brandId) && <option value={form.brandId}>Thương hiệu #{form.brandId} (không có trong danh sách công khai)</option>}{brands.map((b) => <option value={b.id} key={b.id}>{b.name}{b.isActive ? '' : ' (đã ẩn)'}</option>)}</select></label>
        <Input label="Giá gốc" required type="number" min="0" max="9999999999999.99" step="0.01" value={form.basePrice} onChange={(e) => setForm({ ...form, basePrice: Number(e.target.value) })} />
        <label>Mô tả<textarea className="input mt-2" value={form.description ?? ''} onChange={(e) => setForm({ ...form, description: e.target.value || null })} /></label>
        {create && <div className="space-y-4 sm:col-span-2"><h2 className="text-xl">SKU ban đầu</h2>{initialVariants.map((v, index) => <div className="space-y-3 border p-4" key={index}><VariantFields value={v} onChange={(value) => setInitialVariants((items) => items.map((item, i) => i === index ? value : item))} />{initialVariants.length > 1 && <Button variant="secondary" onClick={() => setInitialVariants((items) => items.filter((_, i) => i !== index))}>Bỏ SKU này</Button>}</div>)}<Button variant="secondary" onClick={() => setInitialVariants((items) => [...items, { ...blankVariant }])}>Thêm SKU</Button><p>Tồn ban đầu do máy chủ khởi tạo; nhập hàng tại chức năng Kho.</p></div>}
        <Button type="submit" loading={busy}>{create ? 'Tạo sản phẩm' : 'Lưu thông tin'}</Button>
      </fieldset>
    </form>}
    {!create && product && <>
      <div className="flex flex-wrap items-center gap-4"><p>Trạng thái: {product.isActive ? 'Đang hiện' : 'Đã ẩn'}</p>{admin && <Button disabled={busy} variant="secondary" onClick={() => setConfirmation({ active: !product.isActive })}>{product.isActive ? 'Ẩn sản phẩm' : 'Hiện sản phẩm'}</Button>}</div>
      <div className="flex justify-between gap-4"><h2 className="text-2xl">Các SKU</h2>{admin && <Button disabled={busy} onClick={() => { setEditingId(null); setVariant({ ...blankVariant }) }}>Thêm SKU</Button>}</div>
      {!product.variants.length ? <EmptyState message="Sản phẩm chưa có SKU." /> : <div className="overflow-x-auto"><table className="w-full min-w-[750px] bg-white text-left"><thead><tr>{['SKU', 'Thuộc tính', 'Giá bán', 'Tồn', 'Trạng thái', 'Thao tác'].map((s) => <th className="p-3 border-b" key={s}>{s}</th>)}</tr></thead><tbody>{product.variants.map((v) => <tr key={v.id}><td className="p-3 border-b">{v.sku}</td><td className="p-3 border-b">{[v.color, v.size, v.material].filter(Boolean).join(' / ') || 'Không có'}</td><td className="p-3 border-b">{money(v.effectivePrice)}</td><td className="p-3 border-b">{v.inventory.quantityAvailable}</td><td className="p-3 border-b">{v.isActive ? 'Đang hiện' : 'Đã ẩn'}</td><td className="p-3 border-b">{admin ? <div className="flex gap-2"><Button disabled={busy} variant="secondary" onClick={() => { setEditingId(v.id); setVariant({ sku: v.sku, color: v.color, size: v.size, material: v.material, priceOverride: v.priceOverride }) }}>Sửa</Button><Button disabled={busy} variant="secondary" onClick={() => setConfirmation({ variant: v, active: !v.isActive })}>{v.isActive ? 'Ẩn' : 'Hiện'}</Button></div> : 'Chỉ xem'}</td></tr>)}</tbody></table></div>}
    </>}
    {!create && admin && product && <ProductImages key={product.id} productId={product.id} />}
    <Modal open={variant !== null} title={editingId ? 'Sửa SKU' : 'Thêm SKU'} dismissible={!busy} onClose={() => setVariant(null)}>
      {variant && <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void write(() => editingId ? updateAdminVariant(editingId, variant) : addAdminVariant(Number(id), variant), () => setVariant(null)) }}><fieldset disabled={busy} className="space-y-4"><VariantFields value={variant} onChange={setVariant} />{error && <ErrorState message={error} />}<Button type="submit" loading={busy}>Lưu SKU</Button></fieldset></form>}
    </Modal>
    <Modal open={confirmation !== null} title="Xác nhận đổi trạng thái" dismissible={!busy} onClose={() => setConfirmation(null)}>
      {confirmation && <div className="space-y-4"><p>{confirmation.active ? 'Hiện' : 'Ẩn'} {confirmation.variant ? `SKU ${confirmation.variant.sku}` : 'sản phẩm này'}?</p>{error && <ErrorState message={error} />}<Button loading={busy} onClick={() => void write(() => confirmation.variant ? setAdminVariantStatus(confirmation.variant.id, { isActive: confirmation.active }) : setAdminProductStatus(Number(id), { isActive: confirmation.active }), () => setConfirmation(null))}>Xác nhận</Button></div>}
    </Modal>
  </section>
}
