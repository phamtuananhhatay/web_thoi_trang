import { useId } from 'react'
import { Link } from 'react-router'
import {
  formatVariantOptionLabel,
  getSelectedSlotVariant,
  hasInStockVariant,
  resolveSlotImagePath,
} from '../../utils/mix-match'
import type { StudioSlotItem, StudioSlotMeta } from '../../utils/mix-match'
import { Button } from '../ui/Button'
import { ProductImage } from '../ui/ProductImage'

interface OutfitSlotProps {
  meta: StudioSlotMeta
  item: StudioSlotItem | null
  slotError?: string | null
  onChangeVariant: (variantId: number | null) => void
  onRemove: () => void
  onFocusWardrobeSlot: () => void
  formatCurrency: (amount: number) => string
}

export function OutfitSlot({
  meta,
  item,
  slotError,
  onChangeVariant,
  onRemove,
  onFocusWardrobeSlot,
  formatCurrency,
}: OutfitSlotProps) {
  const selectId = useId()

  if (!item) {
    return (
      <article className="flex min-w-0 flex-col justify-between border border-dashed border-stone-300 bg-white p-4">
        <div className="min-w-0 space-y-3">
          <p className="text-xs font-medium tracking-wide text-stone-500 uppercase">{meta.label}</p>
          {slotError ? (
            <p role="alert" className="break-words border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-900">
              {slotError}
            </p>
          ) : (
            <p className="break-words text-sm text-stone-600">{meta.emptyHint}</p>
          )}
        </div>
        <div className="mt-4">
          <Button variant="secondary" className="w-full" onClick={onFocusWardrobeSlot}>
            Chọn từ tủ đồ
          </Button>
        </div>
      </article>
    )
  }

  const { product } = item
  const selectedVariant = getSelectedSlotVariant(item)
  const imagePath = resolveSlotImagePath(product, selectedVariant)
  const anyInStock = hasInStockVariant(product)

  return (
    <article className="flex min-w-0 flex-col justify-between border border-stone-300 bg-white">
      <div className="min-w-0">
        <ProductImage
          key={`${product.id}:${selectedVariant?.id ?? 'none'}:${imagePath ?? ''}`}
          imagePath={imagePath}
          alt={product.name}
        />
        <div className="min-w-0 space-y-3 p-4">
          <div className="flex items-start justify-between gap-2">
            <p className="min-w-0 break-words text-xs font-medium tracking-wide text-stone-500 uppercase">
              {meta.label}
              {item.isDress ? ' · Đầm' : ''}
            </p>
            <Link to={`/products/${product.id}`} className="shrink-0 text-xs underline hover:text-stone-600">
              Xem sản phẩm
            </Link>
          </div>

          <h3 className="break-words text-base font-medium text-stone-950">{product.name}</h3>

          <p className="text-sm font-medium text-stone-900">
            {selectedVariant
              ? formatCurrency(selectedVariant.effectivePrice)
              : `Giá đại diện: ${formatCurrency(product.representativePrice)}`}
          </p>

          {slotError && (
            <p role="alert" className="break-words border border-red-200 bg-red-50 px-2.5 py-2 text-xs text-red-900">
              {slotError}
            </p>
          )}

          {product.variants.length > 0 ? (
            <div className="min-w-0">
              <label htmlFor={selectId} className="mb-1.5 block text-xs font-medium text-stone-800">
                Phiên bản (SKU)
              </label>
              <select
                id={selectId}
                aria-label={`Phiên bản khay ${meta.label}`}
                className="input max-w-full overflow-hidden py-2 text-ellipsis text-sm"
                value={selectedVariant?.id ?? ''}
                onChange={(event) => {
                  const raw = event.target.value
                  onChangeVariant(raw ? Number(raw) : null)
                }}
              >
                <option value="">Chọn phiên bản (SKU)</option>
                {product.variants.map((variant) => (
                  <option key={variant.id} value={variant.id}>
                    {formatVariantOptionLabel(variant, formatCurrency)}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <p role="alert" className="text-xs text-red-800">
              Sản phẩm hiện chưa có phiên bản khả dụng.
            </p>
          )}

          <p
            role="status"
            className={`break-words text-xs ${
              !anyInStock || (selectedVariant && !selectedVariant.inStock)
                ? 'text-red-800'
                : !selectedVariant
                  ? 'text-amber-900'
                  : 'text-green-800'
            }`}
          >
            {!anyInStock
              ? 'Tất cả phiên bản đã hết hàng'
              : !selectedVariant
                ? 'Vui lòng chọn phiên bản (SKU) cụ thể'
                : selectedVariant.inStock
                  ? `Còn hàng · SKU: ${selectedVariant.sku}`
                  : `Hết hàng · SKU: ${selectedVariant.sku}`}
          </p>

          {item.note && (
            <p className="break-words border border-stone-200 bg-stone-50 px-2.5 py-2 text-xs text-stone-700">
              {item.note}
            </p>
          )}
        </div>
      </div>

      <div className="border-t border-stone-200 p-3">
        <Button variant="ghost" className="w-full" onClick={onRemove}>
          Bỏ món khỏi khay
        </Button>
      </div>
    </article>
  )
}
