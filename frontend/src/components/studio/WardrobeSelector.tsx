import { useRef } from 'react'
import type { KeyboardEvent } from 'react'
import { Link } from 'react-router'
import type { PublicProduct } from '../../types/catalog'
import { STUDIO_SLOTS, hasInStockVariant } from '../../utils/mix-match'
import type { OutfitSlots, StudioSlotKey } from '../../utils/mix-match'
import { Button } from '../ui/Button'
import { EmptyState, ErrorState, LoadingState } from '../ui/DataState'
import { ProductImage } from '../ui/ProductImage'

export type WardrobeSlotState = {
  status: 'loading' | 'error' | 'ready'
  errorMessage?: string
  products: PublicProduct[]
  truncated: boolean
}

interface WardrobeSelectorProps {
  activeSlot: StudioSlotKey
  onChangeSlot: (slot: StudioSlotKey) => void
  slotStates: Record<StudioSlotKey, WardrobeSlotState>
  outfit: OutfitSlots
  onSelectProduct: (product: PublicProduct) => void
  onRetrySlot: (slot: StudioSlotKey) => void
  formatCurrency: (amount: number) => string
}

export function WardrobeSelector({
  activeSlot,
  onChangeSlot,
  slotStates,
  outfit,
  onSelectProduct,
  onRetrySlot,
  formatCurrency,
}: WardrobeSelectorProps) {
  const currentState = slotStates[activeSlot]
  const currentSelectedProductId = outfit[activeSlot]?.product.id ?? null
  const tabRefs = useRef<Partial<Record<StudioSlotKey, HTMLButtonElement | null>>>({})

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) {
    let nextIndex: number | null = null
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % STUDIO_SLOTS.length
    else if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + STUDIO_SLOTS.length) % STUDIO_SLOTS.length
    else if (event.key === 'Home') nextIndex = 0
    else if (event.key === 'End') nextIndex = STUDIO_SLOTS.length - 1

    if (nextIndex !== null) {
      event.preventDefault()
      const nextSlot = STUDIO_SLOTS[nextIndex].key
      onChangeSlot(nextSlot)
      tabRefs.current[nextSlot]?.focus()
    }
  }

  return (
    <section aria-label="Tủ đồ sản phẩm" className="min-w-0 space-y-5">
      <div>
        <h2 className="text-2xl font-medium">Tủ đồ</h2>
        <p className="mt-1 text-sm text-stone-600">
          Chọn từng nhóm sản phẩm bên dưới để đưa lên bàn phối. Mỗi khay giữ tối đa một món.
        </p>
      </div>

      <div role="tablist" aria-label="Nhóm tủ đồ" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {STUDIO_SLOTS.map((slot, index) => {
          const isActive = slot.key === activeSlot
          const hasPicked = outfit[slot.key] !== null
          return (
            <button
              key={slot.key}
              ref={(node) => {
                tabRefs.current[slot.key] = node
              }}
              id={`studio-tab-${slot.key}`}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-controls="studio-wardrobe-panel"
              tabIndex={isActive ? 0 : -1}
              onClick={() => onChangeSlot(slot.key)}
              onKeyDown={(event) => handleTabKeyDown(event, index)}
              className={`min-h-11 min-w-0 cursor-pointer border px-3 py-2 text-left text-sm font-medium transition-colors ${
                isActive
                  ? 'border-stone-950 bg-stone-950 text-white'
                  : 'border-stone-300 bg-white text-stone-900 hover:border-stone-900'
              }`}
            >
              <span className="block truncate">{slot.label}</span>
              <span className={`block truncate text-xs font-normal ${isActive ? 'text-stone-200' : 'text-stone-500'}`}>
                {hasPicked ? 'Đã chọn 1 món' : 'Đang trống'}
              </span>
            </button>
          )
        })}
      </div>

      <div
        id="studio-wardrobe-panel"
        role="tabpanel"
        aria-labelledby={`studio-tab-${activeSlot}`}
        className="min-w-0"
      >
        {currentState.status === 'loading' && (
          <LoadingState message="Đang tải danh sách sản phẩm cho khay này…" />
        )}

        {currentState.status === 'error' && (
          <ErrorState
            message={currentState.errorMessage || 'Không tải được danh sách sản phẩm.'}
            onRetry={() => onRetrySlot(activeSlot)}
          />
        )}

        {currentState.status === 'ready' && currentState.products.length === 0 && (
          <EmptyState message="Hiện chưa có sản phẩm đang bán trong nhóm này. Bạn vẫn có thể phối các khay còn lại." />
        )}

        {currentState.status === 'ready' && currentState.products.length > 0 && (
          <div className="space-y-4">
            {currentState.truncated && (
              <p role="status" className="border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-600">
                Danh sách tủ đồ trong bản demo hiển thị tối đa 50 sản phẩm đầu tiên của nhóm danh mục gốc.
              </p>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {currentState.products.map((product) => {
                const thumb = product.images.find((img) => img.isThumbnail) ?? product.images[0]
                const inStock = hasInStockVariant(product)
                const isSelected = currentSelectedProductId === product.id

                return (
                  <article
                    key={product.id}
                    className={`flex min-w-0 flex-col justify-between border bg-white ${
                      isSelected ? 'border-stone-950 ring-1 ring-stone-950' : 'border-stone-200'
                    }`}
                  >
                    <div className="min-w-0">
                      <ProductImage imagePath={thumb?.imageUrl} alt={product.name} />
                      <div className="space-y-1.5 p-4">
                        <h3 className="break-words text-base font-medium">
                          <Link to={`/products/${product.id}`} className="hover:underline">
                            {product.name}
                          </Link>
                        </h3>
                        <p className="text-sm text-stone-800">{formatCurrency(product.representativePrice)}</p>
                        <p className={`text-xs ${inStock ? 'text-stone-600' : 'text-red-800'}`}>
                          {inStock ? `${product.variants.length} phiên bản` : 'Tạm hết hàng'}
                        </p>
                      </div>
                    </div>
                    <div className="p-4 pt-0">
                      <Button
                        variant={isSelected ? 'secondary' : 'primary'}
                        className="w-full"
                        onClick={() => onSelectProduct(product)}
                      >
                        {isSelected ? 'Đang trên bàn phối' : currentSelectedProductId ? 'Thay vào khay' : 'Chọn phối'}
                      </Button>
                    </div>
                  </article>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
