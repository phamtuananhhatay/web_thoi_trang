import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { useAuth } from '../../contexts/useAuth'
import type { PublicProduct, PublicVariant } from '../../types/catalog'
import { selectTryOnGarment } from '../../utils/tryon-image'
import { getImageUrl } from '../../utils/image-url'
import { Button } from '../ui/Button'
import { TryOnModal } from './TryOnModal'

export function TryOnButton({ product, variant, categorySlug }: { product: PublicProduct; variant?: PublicVariant; categorySlug?: string }) {
  const { state: auth } = useAuth()
  const location = useLocation()
  const [session, setSession] = useState<string | null>(null)
  const image = variant && selectTryOnGarment(product, variant)
  const local = image && /^\/uploads\/products\/[0-9a-f-]{36}\.(jpg|png|webp)$/i.test(image.imageUrl)
  const url = local ? getImageUrl(image.imageUrl) : undefined
  const selection = `${product.id}:${variant?.id}:${image?.id}:${url}:${auth.status === 'authenticated' ? `${auth.user.id}:${auth.user.role}` : auth.status}`
  const [previousSelection, setPreviousSelection] = useState(selection)
  // Reset before rendering a different selection; switching back must not reopen an old session.
  if (previousSelection !== selection) { setPreviousSelection(selection); setSession(null) }
  if (!categorySlug || !['ao-thun', 'ao-so-mi', 'ao-khoac'].includes(categorySlug)) return null
  const returnTo = new URLSearchParams({ returnTo: location.pathname + location.search + location.hash })
  return <div className="space-y-2 border-t border-stone-200 pt-4">
    {auth.status === 'guest' ? <Link to={`/login?${returnTo}`} className="button button-secondary">Đăng nhập để thử áo AI</Link>
      : auth.status === 'authenticated' && auth.user.role === 'CUSTOMER'
        ? <Button variant="secondary" disabled={!variant || !url} onClick={() => setSession(selection)}>Thử áo bằng AI</Button>
        : <p className="text-sm text-stone-600">{auth.status === 'authenticated' ? 'Thử áo AI dành cho tài khoản khách hàng.' : 'Cần xác minh phiên đăng nhập để thử áo AI.'}</p>}
    <p className="text-sm text-stone-600">{!variant ? 'Chọn đủ màu, size hoặc SKU để thử đúng chiếc áo.' : !url ? 'Chưa có ảnh áo đúng màu để thử. Vui lòng chọn biến thể khác.' : 'Xem ảnh mặc thử tham khảo; không thay thế tư vấn chọn size.'}</p>
    {session === selection && url && variant && auth.status === 'authenticated' && auth.user.role === 'CUSTOMER' &&
      <TryOnModal key={selection} productId={product.id} variantId={variant.id} productName={product.name}
        color={variant.color ?? ''} garmentUrl={url} onClose={() => setSession(null)} />}
  </div>
}
