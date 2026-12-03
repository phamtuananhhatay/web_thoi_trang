import type { AddManyInputItem } from '../types/cart'
import type { Category, PublicProduct, PublicVariant } from '../types/catalog'
import {
  adviseProductFromProfile,
  findCategoryById,
  formatDecimalMm,
  getAdvisorKindBySlug,
  normalizeSizeLabel,
} from './size-advisor'
import type { FitProfile, SizeAdvisorKind } from './size-advisor'

export const STUDIO_ROOT_SLUGS = ['quan-ao', 'trang-suc', 'phu-kien'] as const
export type StudioRootSlug = (typeof STUDIO_ROOT_SLUGS)[number]

export const STUDIO_SLOT_KEYS = ['top', 'bottom', 'jewelry', 'accessory'] as const
export type StudioSlotKey = (typeof STUDIO_SLOT_KEYS)[number]

export interface StudioSlotMeta {
  key: StudioSlotKey
  variantParam: `${StudioSlotKey}Variant`
  label: string
  emptyHint: string
  rootSlug: StudioRootSlug
}

export const STUDIO_SLOTS: readonly StudioSlotMeta[] = [
  {
    key: 'top',
    variantParam: 'topVariant',
    label: 'Áo & đầm',
    emptyHint: 'Chưa chọn áo hoặc đầm.',
    rootSlug: 'quan-ao',
  },
  {
    key: 'bottom',
    variantParam: 'bottomVariant',
    label: 'Quần',
    emptyHint: 'Chưa chọn quần (có thể để trống khi mặc đầm).',
    rootSlug: 'quan-ao',
  },
  {
    key: 'jewelry',
    variantParam: 'jewelryVariant',
    label: 'Trang sức',
    emptyHint: 'Chưa chọn trang sức.',
    rootSlug: 'trang-suc',
  },
  {
    key: 'accessory',
    variantParam: 'accessoryVariant',
    label: 'Phụ kiện',
    emptyHint: 'Chưa chọn phụ kiện.',
    rootSlug: 'phu-kien',
  },
] as const

const TOP_NON_DRESS_SLUGS = ['ao-thun', 'ao-so-mi', 'ao-khoac'] as const
const DRESS_SLUG = 'vay-dam'
const BOTTOM_SLUGS = ['quan-jean', 'quan-tay'] as const

export interface ProductSlotClassification {
  slot: StudioSlotKey
  rootSlug: StudioRootSlug
  isDress: boolean
  advisorKind: SizeAdvisorKind
  categoryName: string
}

export interface StudioSlotItem {
  product: PublicProduct
  variantId: number | null
  isDress: boolean
  advisorKind: SizeAdvisorKind
  note: string | null
}

export type OutfitSlots = Record<StudioSlotKey, StudioSlotItem | null>
export type SlotErrorMap = Record<StudioSlotKey, string | null>

export function createEmptyOutfit(): OutfitSlots {
  return {
    top: null,
    bottom: null,
    jewelry: null,
    accessory: null,
  }
}

export function createEmptySlotErrors(): SlotErrorMap {
  return {
    top: null,
    bottom: null,
    jewelry: null,
    accessory: null,
  }
}

export function getSlotMeta(slot: StudioSlotKey): StudioSlotMeta {
  return STUDIO_SLOTS.find((item) => item.key === slot) ?? STUDIO_SLOTS[0]
}

export function findRootCategories(categories: readonly Category[]): Partial<Record<StudioRootSlug, Category>> {
  const roots: Partial<Record<StudioRootSlug, Category>> = {}
  for (const category of categories) {
    if (!category.isActive || category.parentId !== null) continue
    const slug = category.slug.trim().toLowerCase()
    if ((STUDIO_ROOT_SLUGS as readonly string[]).includes(slug)) {
      roots[slug as StudioRootSlug] = category
    }
  }
  return roots
}

export function classifyProductSlot(
  categories: readonly Category[],
  categoryId: number,
): ProductSlotClassification | null {
  const match = findCategoryById(categories, categoryId)
  if (!match || !match.category.isActive) return null
  if (match.parent && !match.parent.isActive) return null

  const slug = match.category.slug.trim().toLowerCase()
  const parentSlug = match.parent?.slug.trim().toLowerCase() ?? null

  if ((TOP_NON_DRESS_SLUGS as readonly string[]).includes(slug)) {
    return {
      slot: 'top',
      rootSlug: 'quan-ao',
      isDress: false,
      advisorKind: getAdvisorKindBySlug(slug),
      categoryName: match.category.name,
    }
  }

  if (slug === DRESS_SLUG) {
    return {
      slot: 'top',
      rootSlug: 'quan-ao',
      isDress: true,
      advisorKind: 'unsupported',
      categoryName: match.category.name,
    }
  }

  if ((BOTTOM_SLUGS as readonly string[]).includes(slug)) {
    return {
      slot: 'bottom',
      rootSlug: 'quan-ao',
      isDress: false,
      advisorKind: 'pants',
      categoryName: match.category.name,
    }
  }

  if (parentSlug === 'trang-suc') {
    return {
      slot: 'jewelry',
      rootSlug: 'trang-suc',
      isDress: false,
      advisorKind: getAdvisorKindBySlug(slug),
      categoryName: match.category.name,
    }
  }

  if (parentSlug === 'phu-kien') {
    return {
      slot: 'accessory',
      rootSlug: 'phu-kien',
      isDress: false,
      advisorKind: 'unsupported',
      categoryName: match.category.name,
    }
  }

  return null
}

export function hasInStockVariant(product: PublicProduct): boolean {
  return product.variants.some((variant) => variant.inStock)
}

export interface InitialVariantChoice {
  variantId: number | null
  note: string | null
}

export function selectInitialStudioVariant(
  product: PublicProduct,
  advisorKind: SizeAdvisorKind,
  profile: FitProfile | null | undefined,
): InitialVariantChoice {
  if (!product.variants.length) {
    return { variantId: null, note: 'Sản phẩm hiện chưa có phiên bản khả dụng.' }
  }

  const firstInStock = product.variants.find((variant) => variant.inStock)
  if (!firstInStock) {
    return {
      variantId: product.variants[0].id,
      note: 'Tất cả phiên bản của sản phẩm này hiện đã hết hàng.',
    }
  }

  const advice = adviseProductFromProfile(advisorKind, product.variants, profile)
  if (!advice) {
    return { variantId: firstInStock.id, note: null }
  }

  // Nhẫn dùng fallback hiển thị số đo mm, không tự quy đổi sang nhãn số của sản phẩm.
  if (advice.unsupportedReason === 'ring_unit_unconfirmed') {
    const ringNote = advice.ringMeasurement
      ? `Đường kính nhẫn đã lưu: khoảng ${formatDecimalMm(advice.ringMeasurement.diameterMm)} mm. Hãy kiểm tra lại size nhẫn trong danh sách SKU.`
      : null
    return { variantId: firstInStock.id, note: ringNote }
  }

  if (advice.status === 'matched' && advice.recommendedSize) {
    const preferred = product.variants.find(
      (variant) => variant.inStock && normalizeSizeLabel(variant.size) === advice.recommendedSize,
    )
    if (preferred) {
      return {
        variantId: preferred.id,
        note: `Đã ưu tiên chọn size ${advice.recommendedSize} tham khảo theo số đo đã lưu trên thiết bị.`,
      }
    }
  }

  if (advice.status === 'out_of_stock' && advice.recommendedSize) {
    return {
      variantId: null,
      note: `Hồ sơ gợi ý size ${advice.recommendedSize} tham khảo nhưng hiện đã hết hàng. Vui lòng tự chọn phiên bản phù hợp.`,
    }
  }

  if (advice.status === 'unavailable_size' && advice.recommendedSize) {
    return {
      variantId: null,
      note: `Hồ sơ gợi ý size ${advice.recommendedSize} tham khảo nhưng mẫu này không có size ${advice.recommendedSize}. Vui lòng tự chọn phiên bản phù hợp.`,
    }
  }

  return {
    variantId: null,
    note: advice.message,
  }
}

export interface ApplyProductOutcome {
  slots: OutfitSlots
  appliedSlot: StudioSlotKey | null
  clearedBottomForDress: boolean
  notice: string | null
  error: string | null
}

export function applyProductToOutfit(
  current: OutfitSlots,
  categories: readonly Category[],
  product: PublicProduct,
  profile: FitProfile | null | undefined,
): ApplyProductOutcome {
  const classification = classifyProductSlot(categories, product.categoryId)
  if (!classification) {
    return {
      slots: current,
      appliedSlot: null,
      clearedBottomForDress: false,
      notice: null,
      error: `Sản phẩm “${product.name}” thuộc danh mục chưa hỗ trợ trên bàn phối.`,
    }
  }

  const initial = selectInitialStudioVariant(product, classification.advisorKind, profile)
  const nextSlots: OutfitSlots = {
    ...current,
    [classification.slot]: {
      product,
      variantId: initial.variantId,
      isDress: classification.isDress,
      advisorKind: classification.advisorKind,
      note: initial.note,
    },
  }

  let notice: string | null = null
  let clearedBottomForDress = false
  if (classification.slot === 'top' && classification.isDress && current.bottom !== null) {
    nextSlots.bottom = null
    clearedBottomForDress = true
    notice = 'Đã chọn đầm nên khay Quần được để trống mặc định. Bạn vẫn có thể chọn thêm quần nếu muốn.'
  }

  return {
    slots: nextSlots,
    appliedSlot: classification.slot,
    clearedBottomForDress,
    notice,
    error: null,
  }
}

export function updateOutfitSlotVariant(
  current: OutfitSlots,
  slot: StudioSlotKey,
  variantId: number | null,
): OutfitSlots {
  const existing = current[slot]
  if (!existing) return current
  const validVariant =
    variantId !== null ? existing.product.variants.find((variant) => variant.id === variantId) ?? null : null
  return {
    ...current,
    [slot]: {
      ...existing,
      variantId: validVariant ? validVariant.id : null,
      note: null,
    },
  }
}

export function removeOutfitSlot(current: OutfitSlots, slot: StudioSlotKey): OutfitSlots {
  if (!current[slot]) return current
  return {
    ...current,
    [slot]: null,
  }
}

export function getSelectedSlotVariant(item: StudioSlotItem | null): PublicVariant | null {
  if (!item || item.variantId === null) return null
  return item.product.variants.find((variant) => variant.id === item.variantId) ?? null
}

export function resolveSlotImagePath(
  product: PublicProduct,
  selectedVariant: PublicVariant | null,
): string | undefined {
  if (selectedVariant && selectedVariant.images.length > 0) {
    const thumb = selectedVariant.images.find((img) => img.isThumbnail) ?? selectedVariant.images[0]
    return thumb.imageUrl
  }
  if (product.images.length > 0) {
    const thumb = product.images.find((img) => img.isThumbnail) ?? product.images[0]
    return thumb.imageUrl
  }
  return undefined
}

export function formatVariantAttributes(variant: PublicVariant): string {
  const parts = [variant.color, variant.size, variant.material]
    .map((part) => (typeof part === 'string' ? part.trim() : ''))
    .filter(Boolean)
  return parts.length > 0 ? parts.join(' / ') : 'Mặc định'
}

export function formatVariantOptionLabel(
  variant: PublicVariant,
  formatCurrency: (amount: number) => string,
): string {
  const attrs = formatVariantAttributes(variant)
  const stockSuffix = variant.inStock ? '' : ' · Hết hàng'
  return `${attrs} (${variant.sku}) · ${formatCurrency(variant.effectivePrice)}${stockSuffix}`
}

export interface OutfitSummary {
  totalItems: number
  pricedItems: number
  estimatedTotal: number
  missingVariantSlots: StudioSlotMeta[]
  outOfStockSlots: StudioSlotMeta[]
  canPurchaseOutfit: boolean
}

export function computeOutfitSummary(slots: OutfitSlots): OutfitSummary {
  let totalItems = 0
  let pricedItems = 0
  let estimatedTotal = 0
  const missingVariantSlots: StudioSlotMeta[] = []
  const outOfStockSlots: StudioSlotMeta[] = []

  for (const meta of STUDIO_SLOTS) {
    const entry = slots[meta.key]
    if (!entry) continue
    totalItems += 1
    const variant = getSelectedSlotVariant(entry)
    if (!variant) {
      if (!hasInStockVariant(entry.product)) {
        outOfStockSlots.push(meta)
      } else {
        missingVariantSlots.push(meta)
      }
      continue
    }
    pricedItems += 1
    estimatedTotal += variant.effectivePrice
    if (!variant.inStock) {
      outOfStockSlots.push(meta)
    }
  }

  return {
    totalItems,
    pricedItems,
    estimatedTotal,
    missingVariantSlots,
    outOfStockSlots,
    canPurchaseOutfit: totalItems > 0 && missingVariantSlots.length === 0 && outOfStockSlots.length === 0,
  }
}

export function buildOutfitBatchItems(slots: OutfitSlots): AddManyInputItem[] {
  const summary = computeOutfitSummary(slots)
  if (!summary.canPurchaseOutfit) return []

  const items: AddManyInputItem[] = []
  for (const meta of STUDIO_SLOTS) {
    const entry = slots[meta.key]
    if (!entry) continue
    const selectedVariant = getSelectedSlotVariant(entry)
    if (!selectedVariant || !selectedVariant.inStock) return []
    items.push({
      variantId: selectedVariant.id,
      quantity: 1,
      label: `${entry.product.name} (${formatVariantAttributes(selectedVariant)})`,
    })
  }
  return items
}

/* ============================================================================
 * Stage S4 — Mã hóa / Khôi phục URL & Chuẩn hóa màu / Gợi ý bộ phối đơn giản
 * ========================================================================== */

export function parsePositiveSafeId(raw: string | null | undefined): number | null {
  if (typeof raw !== 'string') return null
  const trimmed = raw.trim()
  if (!/^\d+$/.test(trimmed)) return null
  const id = Number(trimmed)
  if (!Number.isSafeInteger(id) || id <= 0) return null
  return id
}

export interface ParsedSlotQueryEntry {
  productId: number | null
  rawProduct: string | null
  variantId: number | null
  rawVariant: string | null
  hasVariantParam: boolean
}

export interface ParsedOutfitQuery {
  mode: 'empty' | 'outfit' | 'seed'
  slots: Record<StudioSlotKey, ParsedSlotQueryEntry | null>
  seed: {
    productId: number | null
    rawProduct: string | null
    variantId: number | null
    rawVariant: string | null
    hasVariantParam: boolean
  } | null
  requiredProductIds: number[]
}

export function parseOutfitSearchParams(searchParams: URLSearchParams): ParsedOutfitQuery {
  const slots: Record<StudioSlotKey, ParsedSlotQueryEntry | null> = {
    top: null,
    bottom: null,
    jewelry: null,
    accessory: null,
  }
  let hasExplicitOutfitParam = false
  const idSet = new Set<number>()

  for (const meta of STUDIO_SLOTS) {
    const rawProduct = searchParams.get(meta.key)
    const rawVariant = searchParams.get(meta.variantParam)
    if (rawProduct !== null || rawVariant !== null) {
      hasExplicitOutfitParam = true
      const productId = parsePositiveSafeId(rawProduct)
      const variantId = parsePositiveSafeId(rawVariant)
      if (productId !== null) idSet.add(productId)
      slots[meta.key] = {
        productId,
        rawProduct,
        variantId,
        rawVariant,
        hasVariantParam: rawVariant !== null,
      }
    }
  }

  // Nếu đã có bản phối trong query, ưu tiên dữ liệu bản phối; seed chỉ khởi tạo khi chưa có lựa chọn khay.
  if (hasExplicitOutfitParam) {
    return {
      mode: 'outfit',
      slots,
      seed: null,
      requiredProductIds: [...idSet],
    }
  }

  const rawSeedProduct = searchParams.get('seedProduct')
  const rawSeedVariant = searchParams.get('seedVariant')
  if (rawSeedProduct !== null || rawSeedVariant !== null) {
    const productId = parsePositiveSafeId(rawSeedProduct)
    const variantId = parsePositiveSafeId(rawSeedVariant)
    if (productId !== null) idSet.add(productId)
    return {
      mode: 'seed',
      slots,
      seed: {
        productId,
        rawProduct: rawSeedProduct,
        variantId,
        rawVariant: rawSeedVariant,
        hasVariantParam: rawSeedVariant !== null,
      },
      requiredProductIds: [...idSet],
    }
  }

  return {
    mode: 'empty',
    slots,
    seed: null,
    requiredProductIds: [],
  }
}

export function serializeOutfitSearchParams(slots: OutfitSlots): URLSearchParams {
  // Chỉ ghi lựa chọn sản phẩm và biến thể hợp lệ, tuyệt đối không đưa số đo cá nhân vào URL.
  const params = new URLSearchParams()
  for (const meta of STUDIO_SLOTS) {
    const entry = slots[meta.key]
    if (!entry) continue
    params.set(meta.key, String(entry.product.id))
    const selectedVariant = getSelectedSlotVariant(entry)
    if (selectedVariant) {
      params.set(meta.variantParam, String(selectedVariant.id))
    }
  }
  return params
}

export function buildShareableOutfitUrl(slots: OutfitSlots, baseOriginAndPath?: string): string {
  const base =
    baseOriginAndPath ??
    (typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '/mix-and-match')
  const query = serializeOutfitSearchParams(slots).toString()
  return query ? `${base}?${query}` : base
}

export interface ProductFetchFailure {
  status?: number
  message: string
}

export interface HydrateOutfitResult {
  slots: OutfitSlots
  slotErrors: SlotErrorMap
  boardError: string | null
  seedAppliedSlot: StudioSlotKey | null
  normalizeSeedUrl: boolean
}

export function resolveHydratedOutfit(
  parsed: ParsedOutfitQuery,
  categories: readonly Category[],
  productsById: ReadonlyMap<number, PublicProduct>,
  failuresById: ReadonlyMap<number, ProductFetchFailure>,
  profile: FitProfile | null | undefined,
): HydrateOutfitResult {
  const slots = createEmptyOutfit()
  const slotErrors = createEmptySlotErrors()

  if (parsed.mode === 'empty') {
    return { slots, slotErrors, boardError: null, seedAppliedSlot: null, normalizeSeedUrl: false }
  }

  if (parsed.mode === 'seed' && parsed.seed) {
    const { seed } = parsed
    if (seed.productId === null) {
      return {
        slots,
        slotErrors,
        boardError: 'Mã sản phẩm khởi tạo trong liên kết không hợp lệ.',
        seedAppliedSlot: null,
        normalizeSeedUrl: false,
      }
    }

    const product = productsById.get(seed.productId)
    if (!product) {
      const failure = failuresById.get(seed.productId)
      const message =
        failure?.status === 404
          ? 'Sản phẩm mở từ liên kết không tồn tại hoặc hiện đã ngừng bán.'
          : failure?.message || 'Không tải được thông tin sản phẩm từ liên kết.'
      return {
        slots,
        slotErrors,
        boardError: message,
        seedAppliedSlot: null,
        normalizeSeedUrl: false,
      }
    }

    const classification = classifyProductSlot(categories, product.categoryId)
    if (!classification) {
      return {
        slots,
        slotErrors,
        boardError: `Sản phẩm “${product.name}” thuộc danh mục chưa hỗ trợ trên bàn phối.`,
        seedAppliedSlot: null,
        normalizeSeedUrl: false,
      }
    }

    if (seed.hasVariantParam) {
      if (seed.variantId === null) {
        slots[classification.slot] = {
          product,
          variantId: null,
          isDress: classification.isDress,
          advisorKind: classification.advisorKind,
          note: 'Mã phiên bản (SKU) khởi tạo không hợp lệ. Vui lòng chọn lại phiên bản.',
        }
      } else {
        const variant = product.variants.find((item) => item.id === seed.variantId)
        if (!variant) {
          slots[classification.slot] = {
            product,
            variantId: null,
            isDress: classification.isDress,
            advisorKind: classification.advisorKind,
            note: 'Phiên bản (SKU) khởi tạo không thuộc sản phẩm này. Vui lòng chọn lại phiên bản.',
          }
        } else {
          slots[classification.slot] = {
            product,
            variantId: variant.id,
            isDress: classification.isDress,
            advisorKind: classification.advisorKind,
            note: variant.inStock
              ? null
              : 'Phiên bản được truyền sang hiện đã hết hàng. Hãy đổi sang SKU còn hàng hoặc bỏ món trước khi mua.',
          }
        }
      }
    } else {
      const initial = selectInitialStudioVariant(product, classification.advisorKind, profile)
      slots[classification.slot] = {
        product,
        variantId: initial.variantId,
        isDress: classification.isDress,
        advisorKind: classification.advisorKind,
        note: initial.note,
      }
    }

    return {
      slots,
      slotErrors,
      boardError: null,
      seedAppliedSlot: classification.slot,
      normalizeSeedUrl: true,
    }
  }

  for (const meta of STUDIO_SLOTS) {
    const entry = parsed.slots[meta.key]
    if (!entry) continue

    if (entry.rawProduct === null) {
      slotErrors[meta.key] = `Liên kết khay ${meta.label} thiếu mã sản phẩm.`
      continue
    }

    if (entry.productId === null) {
      slotErrors[meta.key] = `Mã sản phẩm trong liên kết khay ${meta.label} không hợp lệ.`
      continue
    }

    const product = productsById.get(entry.productId)
    if (!product) {
      const failure = failuresById.get(entry.productId)
      slotErrors[meta.key] =
        failure?.status === 404
          ? 'Sản phẩm trong liên kết không tồn tại hoặc hiện đã ngừng bán.'
          : failure?.message || 'Không tải được sản phẩm từ liên kết.'
      continue
    }

    const classification = classifyProductSlot(categories, product.categoryId)
    if (!classification || classification.slot !== meta.key) {
      slotErrors[meta.key] = `Sản phẩm “${product.name}” không phù hợp với khay ${meta.label}.`
      continue
    }

    if (!entry.hasVariantParam) {
      slots[meta.key] = {
        product,
        variantId: null,
        isDress: classification.isDress,
        advisorKind: classification.advisorKind,
        note: 'Liên kết chưa chỉ định phiên bản (SKU). Vui lòng chọn phiên bản cụ thể.',
      }
      continue
    }

    if (entry.variantId === null) {
      slots[meta.key] = {
        product,
        variantId: null,
        isDress: classification.isDress,
        advisorKind: classification.advisorKind,
        note: 'Mã phiên bản (SKU) trong liên kết không hợp lệ. Vui lòng chọn lại phiên bản.',
      }
      continue
    }

    const matchedVariant = product.variants.find((variant) => variant.id === entry.variantId)
    if (!matchedVariant) {
      slots[meta.key] = {
        product,
        variantId: null,
        isDress: classification.isDress,
        advisorKind: classification.advisorKind,
        note: 'Phiên bản (SKU) trong liên kết không thuộc sản phẩm này hoặc đã bị ẩn. Vui lòng chọn lại phiên bản.',
      }
      continue
    }

    slots[meta.key] = {
      product,
      variantId: matchedVariant.id,
      isDress: classification.isDress,
      advisorKind: classification.advisorKind,
      note: matchedVariant.inStock
        ? null
        : 'Phiên bản trong liên kết hiện đã hết hàng. Hãy đổi sang SKU còn hàng hoặc bỏ món trước khi mua.',
    }
  }

  return {
    slots,
    slotErrors,
    boardError: null,
    seedAppliedSlot: null,
    normalizeSeedUrl: false,
  }
}

export type GarmentTone = 'neutral' | 'warm' | 'cool' | 'unknown'
export type JewelryFinish = 'silver' | 'gold' | 'neutral' | 'unknown'

const NEUTRAL_WORDS = new Set([
  'đen',
  'black',
  'trắng',
  'white',
  'kem',
  'cream',
  'ivory',
  'be',
  'beige',
  'nude',
  'xám',
  'ghi',
  'gray',
  'grey',
  'nâu',
  'brown',
  'bạc',
  'silver',
])

const WARM_GARMENT_WORDS = new Set([
  'vàng',
  'yellow',
  'đỏ',
  'red',
  'hồng',
  'pink',
  'cam',
  'orange',
  'gold',
  'vàng đồng',
])

const COOL_GARMENT_WORDS = new Set([
  'xanh',
  'xanh dương',
  'xanh navy',
  'navy',
  'blue',
  'xanh lá',
  'green',
  'tím',
  'purple',
])

const SILVER_JEWELRY_WORDS = new Set(['bạc', 'silver', 'trắng', 'white', 'bạch kim', 'platinum'])
const GOLD_JEWELRY_WORDS = new Set(['vàng', 'gold', 'vàng hồng', 'rose gold', 'ánh kim vàng'])

export function normalizeColorKey(raw: string | null | undefined): string {
  if (typeof raw !== 'string') return ''
  return raw.trim().toLowerCase().replace(/\s+/g, ' ')
}

export function classifyGarmentTone(color: string | null | undefined): GarmentTone {
  const key = normalizeColorKey(color)
  if (!key) return 'unknown'
  if (NEUTRAL_WORDS.has(key)) return 'neutral'
  if (WARM_GARMENT_WORDS.has(key)) return 'warm'
  if (COOL_GARMENT_WORDS.has(key)) return 'cool'
  return 'unknown'
}

export function classifyJewelryFinish(color: string | null | undefined, material?: string | null): JewelryFinish {
  const colorKey = normalizeColorKey(color)
  const materialKey = normalizeColorKey(material)

  // Với trang sức, ưu tiên chất liệu ánh kim hoặc tên màu ánh kim; màu đen/trắng từ ảnh seed giữ trung tính nếu chất liệu đã là bạc/vàng.
  if (GOLD_JEWELRY_WORDS.has(colorKey) || GOLD_JEWELRY_WORDS.has(materialKey)) return 'gold'
  if (SILVER_JEWELRY_WORDS.has(materialKey) || colorKey === 'bạc' || colorKey === 'silver') return 'silver'
  if (NEUTRAL_WORDS.has(colorKey)) return 'neutral'
  return 'unknown'
}

function pickRandom<T>(items: readonly T[], rng: () => number): T {
  const idx = Math.min(items.length - 1, Math.max(0, Math.floor(rng() * items.length)))
  return items[idx]
}

interface CandidateVariantPool {
  eligibleVariants: PublicVariant[]
  requiresManualChoice: boolean
  profileNote: string | null
}

function getProfileAwareCandidates(
  product: PublicProduct,
  advisorKind: SizeAdvisorKind,
  profile: FitProfile | null | undefined,
): CandidateVariantPool {
  const inStockVariants = product.variants.filter((variant) => variant.inStock)
  if (!inStockVariants.length) {
    return { eligibleVariants: [], requiresManualChoice: true, profileNote: null }
  }

  const advice = adviseProductFromProfile(advisorKind, product.variants, profile)
  if (!advice) {
    return { eligibleVariants: inStockVariants, requiresManualChoice: false, profileNote: null }
  }

  if (advice.unsupportedReason === 'ring_unit_unconfirmed') {
    const ringNote = advice.ringMeasurement
      ? `Đường kính nhẫn đã lưu: khoảng ${formatDecimalMm(advice.ringMeasurement.diameterMm)} mm. Hãy kiểm tra lại size nhẫn trong danh sách SKU.`
      : null
    return { eligibleVariants: inStockVariants, requiresManualChoice: false, profileNote: ringNote }
  }

  if (advice.status === 'matched' && advice.recommendedSize) {
    const matching = inStockVariants.filter(
      (variant) => normalizeSizeLabel(variant.size) === advice.recommendedSize,
    )
    if (matching.length > 0) {
      return {
        eligibleVariants: matching,
        requiresManualChoice: false,
        profileNote: `Đã ưu tiên chọn size ${advice.recommendedSize} tham khảo theo số đo đã lưu trên thiết bị.`,
      }
    }
  }

  const fallbackNote =
    advice.status === 'out_of_stock' && advice.recommendedSize
      ? `Hồ sơ gợi ý size ${advice.recommendedSize} tham khảo nhưng hiện đã hết hàng. Vui lòng tự chọn phiên bản phù hợp.`
      : advice.status === 'unavailable_size' && advice.recommendedSize
        ? `Hồ sơ gợi ý size ${advice.recommendedSize} tham khảo nhưng mẫu này không có size ${advice.recommendedSize}. Vui lòng tự chọn phiên bản phù hợp.`
        : advice.message

  return {
    eligibleVariants: [],
    requiresManualChoice: true,
    profileNote: fallbackNote,
  }
}

function chooseProductForSuggestion(
  candidates: readonly PublicProduct[],
  categories: readonly Category[],
  profile: FitProfile | null | undefined,
  rng: () => number,
  avoidProductId?: number | null,
): PublicProduct | null {
  const inStockProducts = candidates.filter(hasInStockVariant)
  if (!inStockProducts.length) return null

  const poolAvoidingCurrent =
    avoidProductId && inStockProducts.length > 1
      ? inStockProducts.filter((product) => product.id !== avoidProductId)
      : inStockProducts

  // Nếu có hồ sơ số đo, ưu tiên chọn mẫu có sẵn size phù hợp còn hàng để giảm trường hợp phải chọn lại tay.
  if (profile) {
    const profileReady = poolAvoidingCurrent.filter((product) => {
      const cls = classifyProductSlot(categories, product.categoryId)
      if (!cls) return false
      return !getProfileAwareCandidates(product, cls.advisorKind, profile).requiresManualChoice
    })
    if (profileReady.length > 0) return pickRandom(profileReady, rng)
  }

  return pickRandom(poolAvoidingCurrent, rng)
}

function chooseHarmonizedVariant(
  pool: CandidateVariantPool,
  slot: StudioSlotKey,
  anchorTone: GarmentTone,
  rng: () => number,
): PublicVariant | null {
  if (pool.requiresManualChoice || pool.eligibleVariants.length === 0) return null

  if (slot === 'jewelry') {
    const preferredFinish: JewelryFinish = anchorTone === 'warm' ? 'gold' : 'silver'
    const matchedMetal = pool.eligibleVariants.filter((variant) => {
      const finish = classifyJewelryFinish(variant.color, variant.material)
      return finish === preferredFinish || finish === 'neutral'
    })
    if (matchedMetal.length > 0) return pickRandom(matchedMetal, rng)
    return pool.eligibleVariants[0]
  }

  if (anchorTone !== 'unknown') {
    const sameOrNeutral = pool.eligibleVariants.filter((variant) => {
      const tone = classifyGarmentTone(variant.color)
      return tone === anchorTone || tone === 'neutral'
    })
    if (sameOrNeutral.length > 0) return pickRandom(sameOrNeutral, rng)
  } else {
    const neutrals = pool.eligibleVariants.filter((variant) => classifyGarmentTone(variant.color) === 'neutral')
    if (neutrals.length > 0) return pickRandom(neutrals, rng)
  }

  return pool.eligibleVariants[0]
}

export interface SuggestedOutfitOutcome {
  slots: OutfitSlots
  explanation: string
  hasItems: boolean
}

export function suggestRandomOutfit(
  productsBySlot: Record<StudioSlotKey, readonly PublicProduct[]>,
  categories: readonly Category[],
  profile: FitProfile | null | undefined,
  options?: { currentTopId?: number | null; rng?: () => number },
): SuggestedOutfitOutcome {
  const rng = options?.rng ?? Math.random
  const nextSlots = createEmptyOutfit()

  const topProduct = chooseProductForSuggestion(
    productsBySlot.top,
    categories,
    profile,
    rng,
    options?.currentTopId,
  )

  let anchorTone: GarmentTone = 'unknown'
  let topIsDress = false

  if (topProduct) {
    const cls = classifyProductSlot(categories, topProduct.categoryId)
    if (cls) {
      topIsDress = cls.isDress
      const pool = getProfileAwareCandidates(topProduct, cls.advisorKind, profile)
      const chosenVariant = chooseHarmonizedVariant(pool, 'top', 'unknown', rng)
      if (chosenVariant) {
        anchorTone = classifyGarmentTone(chosenVariant.color)
      }
      nextSlots.top = {
        product: topProduct,
        variantId: chosenVariant ? chosenVariant.id : null,
        isDress: cls.isDress,
        advisorKind: cls.advisorKind,
        note: pool.profileNote,
      }
    }
  }

  if (!topIsDress) {
    const bottomProduct = chooseProductForSuggestion(productsBySlot.bottom, categories, profile, rng)
    if (bottomProduct) {
      const cls = classifyProductSlot(categories, bottomProduct.categoryId)
      if (cls) {
        const pool = getProfileAwareCandidates(bottomProduct, cls.advisorKind, profile)
        const chosenVariant = chooseHarmonizedVariant(pool, 'bottom', anchorTone, rng)
        if (anchorTone === 'unknown' && chosenVariant) {
          anchorTone = classifyGarmentTone(chosenVariant.color)
        }
        nextSlots.bottom = {
          product: bottomProduct,
          variantId: chosenVariant ? chosenVariant.id : null,
          isDress: false,
          advisorKind: cls.advisorKind,
          note: pool.profileNote,
        }
      }
    }
  }

  let jewelryFinish: JewelryFinish = 'unknown'
  const jewelryProduct = chooseProductForSuggestion(productsBySlot.jewelry, categories, profile, rng)
  if (jewelryProduct) {
    const cls = classifyProductSlot(categories, jewelryProduct.categoryId)
    if (cls) {
      const pool = getProfileAwareCandidates(jewelryProduct, cls.advisorKind, profile)
      const chosenVariant = chooseHarmonizedVariant(pool, 'jewelry', anchorTone, rng)
      if (chosenVariant) {
        jewelryFinish = classifyJewelryFinish(chosenVariant.color, chosenVariant.material)
      }
      nextSlots.jewelry = {
        product: jewelryProduct,
        variantId: chosenVariant ? chosenVariant.id : null,
        isDress: false,
        advisorKind: cls.advisorKind,
        note: pool.profileNote,
      }
    }
  }

  const accessoryProduct = chooseProductForSuggestion(productsBySlot.accessory, categories, profile, rng)
  if (accessoryProduct) {
    const cls = classifyProductSlot(categories, accessoryProduct.categoryId)
    if (cls) {
      const pool = getProfileAwareCandidates(accessoryProduct, cls.advisorKind, profile)
      const chosenVariant = chooseHarmonizedVariant(pool, 'accessory', anchorTone, rng)
      nextSlots.accessory = {
        product: accessoryProduct,
        variantId: chosenVariant ? chosenVariant.id : null,
        isDress: false,
        advisorKind: cls.advisorKind,
        note: pool.profileNote,
      }
    }
  }

  const pickedCount = STUDIO_SLOTS.filter((meta) => nextSlots[meta.key] !== null).length
  if (pickedCount === 0) {
    return {
      slots: nextSlots,
      hasItems: false,
      explanation: 'Hiện chưa có sản phẩm còn hàng trong tủ đồ để tạo bộ phối gợi ý.',
    }
  }

  const tonePhrase =
    anchorTone === 'neutral'
      ? 'trang phục tông trung tính'
      : anchorTone === 'warm'
        ? 'trang phục tông ấm'
        : anchorTone === 'cool'
          ? 'trang phục tông lạnh'
          : 'các thiết kế đang còn hàng'

  const metalPhrase =
    jewelryFinish === 'silver'
      ? ' kết hợp trang sức bạc'
      : jewelryFinish === 'gold'
        ? ' kết hợp trang sức ánh vàng'
        : nextSlots.jewelry
          ? ' kết hợp điểm nhấn trang sức'
          : ''

  return {
    slots: nextSlots,
    hasItems: true,
    explanation: `Gợi ý tham khảo kết hợp ${tonePhrase}${metalPhrase}. Bạn có thể đổi lại từng món hoặc phiên bản tùy ý.`,
  }
}
