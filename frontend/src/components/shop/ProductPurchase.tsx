import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { isCancel } from 'axios'
import type { CategoryData } from '../../hooks/useCategories'
import type { PublicProduct, PublicVariant } from '../../types/catalog'
import { useAuth } from '../../contexts/useAuth'
import { useCart } from '../../contexts/CartContext'
import { toApiError } from '../../utils/api-error'
import {
  adviseProductFromProfile,
  findCategoryById,
  formatDecimalMm,
  getAdvisorKind,
  loadFitProfile,
  normalizeSizeLabel,
} from '../../utils/size-advisor'
import type { FitProfile } from '../../utils/size-advisor'
import { Button } from '../ui/Button'
import { Input } from '../ui/Input'
import { ProductGallery } from './ProductGallery'
import { SizeAdvisorModal } from './SizeAdvisorModal'
import { TryOnButton } from '../tryon/TryOnButton'
const attributes = ['color', 'size', 'material'] as const
const labels = { color: 'Màu', size: 'Size', material: 'Chất liệu' }
type Choices = Partial<Record<typeof attributes[number], string | null>>
const currency = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' })
function buildNextChoices(variants: readonly PublicVariant[], current: Choices, key: typeof attributes[number], value: string | null | undefined): Choices {
  const next: Choices = { ...current, [key]: value }
  // Ưu tiên thuộc tính vừa đổi, bỏ các lựa chọn cũ không còn khớp.
  for (const other of attributes) {
    if (other !== key && !variants.some((v) => attributes.every((k) => next[k] === undefined || next[k] === v[k]))) delete next[other]
  }
  return next
}
export function ProductPurchase({ product, catalog, refreshProduct }: { product: PublicProduct; catalog?: CategoryData; refreshProduct: () => Promise<void> }) {
  const { state: auth } = useAuth()
  const cart = useCart()
  const location = useLocation()
  const [choices, setChoices] = useState<Choices>({})
  const [explicitId, setExplicitId] = useState<number>()
  const [quantity, setQuantity] = useState('1')
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState('')
  const [success, setSuccess] = useState(false)
  const [advisorOpen, setAdvisorOpen] = useState(false)
  const [advisorNotice, setAdvisorNotice] = useState('')
  const [profile, setProfile] = useState<FitProfile | null>(() => loadFitProfile())
  const sending = useRef(false)
  const alive = useRef(false)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  const candidates = product.variants.filter((variant) => attributes.every((key) => choices[key] === undefined || choices[key] === variant[key]))
  const selected = candidates.length === 1 ? candidates[0] : candidates.find((variant) => variant.id === explicitId)
  const amount = Number(quantity)
  const validQuantity = /^\d+$/.test(quantity) && Number.isInteger(amount) && amount >= 1 && amount <= 20
  const existing = selected && cart.state.status === 'success' ? cart.state.cart.items.find((item) => item.variantId === selected.id)?.quantity ?? 0 : 0
  const exceeds = validQuantity && existing + amount > 20
  const categoryMatch = catalog?.categories.length ? findCategoryById(catalog.categories, product.categoryId) : null
  const advisorKind = catalog?.categories.length ? getAdvisorKind(catalog.categories, product.categoryId) : 'unsupported'
  const profileAdvice = adviseProductFromProfile(advisorKind, product.variants, profile)
  const currentNormalizedSize = normalizeSizeLabel(choices.size ?? selected?.size)
  function choose(key: typeof attributes[number], raw: string) {
    const value = raw === '' ? undefined : JSON.parse(raw) as string | null
    const next = buildNextChoices(product.variants, choices, key, value)
    setChoices(next); setExplicitId(undefined); setMessage(''); setAdvisorNotice('')
  }
  function applyAdvisorSize(rawSize: string) {
    const next = buildNextChoices(product.variants, choices, 'size', rawSize)
    const remaining = product.variants.filter((v) => attributes.every((k) => next[k] === undefined || next[k] === v[k]))
    setChoices(next); setExplicitId(undefined); setMessage('')
    setAdvisorNotice(
      remaining.length > 1
        ? `Đã áp dụng size ${rawSize} tham khảo. Hãy chọn thêm màu, chất liệu hoặc SKU cụ thể bên dưới.`
        : `Đã áp dụng size ${rawSize} tham khảo.`,
    )
  }
  async function add() {
    if (sending.current || !selected || !selected.inStock || !validQuantity || exceeds || cart.busy) return
    sending.current = true; setPending(true); setMessage(''); setSuccess(false)
    try {
      await cart.add(selected.id, amount)
      if (alive.current) { setSuccess(true); setMessage('Đã thêm sản phẩm vào giỏ hàng.') }
    } catch (failure) {
      if (!alive.current || isCancel(failure)) return
      const error = toApiError(failure)
      setMessage(error.status ? error.message : 'Chưa xác nhận được kết quả thêm giỏ. Hãy kiểm tra giỏ trước khi thêm lại.'); setSuccess(false)
      // Chỉ đọc lại dữ liệu, không tự gửi lại thao tác cộng dồn.
      await cart.refresh()
      if ([400, 404, 409].includes(error.status ?? 0) && alive.current) await refreshProduct()
    } finally {
      sending.current = false
      if (alive.current) setPending(false)
    }
  }
  const images = selected?.images.length ? selected.images : product.images
  const returnTo = new URLSearchParams({ returnTo: location.pathname + location.search + location.hash })
  return <article className="grid gap-8 md:grid-cols-2">
    <ProductGallery key={`${product.id}:${selected?.id ?? 'product'}`} images={images} name={product.name} />
    <div className="min-w-0 space-y-6">
      <h1 className="break-words font-brand text-4xl">{product.name}</h1>
      <p className="text-xl">{selected ? 'Giá: ' : 'Giá đại diện: '}{currency.format(selected?.effectivePrice ?? product.representativePrice)}</p>
      <p className="whitespace-pre-wrap break-words">{product.description?.trim() || 'Sản phẩm chưa có mô tả.'}</p>
      <fieldset disabled={pending} className="space-y-4">
        <legend className="mb-3 font-medium">Chọn phiên bản</legend>
        <div className="flex flex-wrap items-center gap-3">
          {product.variants.length > 0 && (
            <Button
              variant="secondary"
              disabled={pending}
              onClick={() => {
                setProfile(loadFitProfile())
                setAdvisorOpen(true)
              }}
            >
              Tư vấn chọn size
            </Button>
          )}
        </div>
        {profileAdvice && profileAdvice.status === 'matched' && profileAdvice.matchedVariantSize !== null && (
          <div className="flex flex-wrap items-center justify-between gap-2 border border-stone-200 bg-stone-50 px-3 py-2 text-sm">
            <span>
              {currentNormalizedSize === profileAdvice.recommendedSize
                ? `Đang chọn size ${profileAdvice.recommendedSize} (khớp số đo tham khảo đã lưu).`
                : `Gợi ý tham khảo từ số đo đã lưu: Size ${profileAdvice.recommendedSize}.`}
            </span>
            {currentNormalizedSize !== profileAdvice.recommendedSize && (
              <Button
                variant="ghost"
                disabled={pending}
                onClick={() => applyAdvisorSize(profileAdvice.matchedVariantSize!)}
              >
                Áp dụng size {profileAdvice.recommendedSize}
              </Button>
            )}
          </div>
        )}
        {profileAdvice && profileAdvice.status === 'out_of_stock' && (
          <p className="border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-700">
            Theo số đo đã lưu, size tham khảo {profileAdvice.recommendedSize} hiện đã hết hàng ở mẫu này.
          </p>
        )}
        {profileAdvice && profileAdvice.status === 'unavailable_size' && (
          <p className="border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-700">
            Theo số đo đã lưu, mẫu này không có size tham khảo {profileAdvice.recommendedSize}. Vui lòng chọn size thủ công.
          </p>
        )}
        {profileAdvice && profileAdvice.kind === 'ring' && profileAdvice.ringMeasurement && (
          <p className="border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-700">
            Số đo nhẫn đã lưu trên thiết bị: đường kính khoảng {formatDecimalMm(profileAdvice.ringMeasurement.diameterMm)} mm. Hãy đối chiếu để chọn size thủ công.
          </p>
        )}
        {advisorNotice && <p role="status" className="text-sm text-stone-700">{advisorNotice}</p>}
        {attributes.map((key) => {
          const values = [...new Set(product.variants.map((v) => v[key]))]
          if (values.length === 1) return values[0] === null ? null : <p key={key}>{labels[key]}: {values[0]}</p>
          if (!values.length) return null
          return <label key={key} className="block font-medium">{labels[key]}<select className="input mt-2" aria-label={labels[key]} value={choices[key] === undefined ? '' : JSON.stringify(choices[key])} onChange={(event) => choose(key, event.target.value)}><option value="">Chọn {labels[key].toLowerCase()}</option>{values.map((value) => <option key={JSON.stringify(value)} value={JSON.stringify(value)}>{value ?? 'Không áp dụng'}</option>)}</select></label>
        })}
        {candidates.length > 1 && <label className="block font-medium">SKU<select className="input mt-2" aria-label="SKU" value={selected?.id ?? ''} onChange={(event) => { setExplicitId(Number(event.target.value) || undefined); setMessage('') }}><option value="">Chọn SKU cụ thể</option>{candidates.map((v: PublicVariant) => <option key={v.id} value={v.id}>{v.sku} · {attributes.map((k) => v[k]).filter(Boolean).join(' / ')}{v.inStock ? '' : ' · Hết hàng'}</option>)}</select></label>}
      </fieldset>
      <p role="status">{!product.variants.length ? 'Sản phẩm chưa có phiên bản khả dụng.' : !selected ? 'Hãy chọn phiên bản phù hợp.' : selected.inStock ? `Còn hàng · SKU: ${selected.sku}` : `Hết hàng · SKU: ${selected.sku}`}</p>
      <div className="flex items-end gap-2"><Button variant="secondary" aria-label="Giảm số lượng" disabled={pending || !validQuantity || amount <= 1} onClick={() => setQuantity(String(amount - 1))}>−</Button><Input label="Số lượng" type="number" min="1" max="20" step="1" value={quantity} disabled={pending} onChange={(event) => { setQuantity(event.target.value); setMessage('') }} error={!validQuantity ? 'Số lượng phải là số nguyên từ 1 đến 20.' : exceeds ? 'Tổng số lượng SKU trong giỏ không được vượt quá 20.' : undefined} /><Button variant="secondary" aria-label="Tăng số lượng" disabled={pending || !validQuantity || amount >= 20} onClick={() => setQuantity(String(amount + 1))}>+</Button></div>
      {auth.status === 'guest' ? <Link className="button button-primary" to={`/login?${returnTo}`}>Đăng nhập để thêm vào giỏ</Link> : auth.status === 'authenticated' && auth.user.role === 'CUSTOMER' ? <Button loading={pending} disabled={cart.busy || !selected?.inStock || !validQuantity || exceeds} onClick={() => { void add() }}>Thêm vào giỏ</Button> : <p>{auth.status === 'authenticated' ? 'Giỏ hàng dành cho tài khoản khách hàng.' : auth.status === 'checking' ? 'Đang kiểm tra phiên đăng nhập…' : 'Chưa xác minh được phiên đăng nhập. Vui lòng thử lại ở phần tài khoản.'}</p>}
      {message && <p role={success ? 'status' : 'alert'} className={success ? 'text-green-800' : 'text-red-800'}>{message}</p>}
      <TryOnButton product={product} variant={selected} categorySlug={categoryMatch?.category.slug} />
    </div>
    <SizeAdvisorModal
      open={advisorOpen}
      onClose={() => setAdvisorOpen(false)}
      productName={product.name}
      categoryName={categoryMatch?.category.name}
      catalogError={catalog?.error || undefined}
      onRetryCatalog={catalog?.retry}
      kind={advisorKind}
      variants={product.variants}
      profile={profile}
      onProfileChange={setProfile}
      onApplySize={applyAdvisorSize}
    />
  </article>
}
