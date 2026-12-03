import type { Category, PublicVariant } from '../types/catalog'

export const FIT_PROFILE_STORAGE_KEY = 'aura_fit_profile_v1'

export type FitPreference = 'regular' | 'relaxed'

export interface FitProfile {
  version: 1
  heightCm?: number
  weightKg?: number
  fitPreference?: FitPreference
  waistCm?: number
  ringDiameterMm?: number
  necklaceLengthCm?: number
}

export type SizeAdvisorKind = 'top' | 'pants' | 'ring' | 'necklace' | 'unsupported'

export type SizeAdviceStatus =
  | 'matched'
  | 'out_of_stock'
  | 'unavailable_size'
  | 'unsupported'
  | 'invalid_input'

export type UnsupportedReason =
  | 'category_not_supported'
  | 'unrecognized_product_sizes'
  | 'exceeds_relaxed_table'
  | 'ring_unit_unconfirmed'

export interface VariantSizeOption {
  label: string
  rawSize: string
  inStock: boolean
}

export interface NecklaceLengthOption {
  label: string
  rawSize: string
  inStock: boolean
  lengthCm: number | null
  placementHint: string | null
}

export interface RingMeasurement {
  diameterMm: number
  circumferenceMm: number
}

export type SizeFieldKey =
  | 'heightCm'
  | 'weightKg'
  | 'fitPreference'
  | 'waistCm'
  | 'ringValueMm'
  | 'necklaceSize'

export type SizeFieldErrors = Partial<Record<SizeFieldKey, string>>

export interface SizeAdviceResult {
  kind: SizeAdvisorKind
  status: SizeAdviceStatus
  recommendedSize: string | null
  matchedVariantSize: string | null
  availableSizes: VariantSizeOption[]
  message: string
  disclaimer: string
  relaxedNote?: string
  unsupportedReason?: UnsupportedReason
  ringMeasurement?: RingMeasurement
  fieldErrors?: SizeFieldErrors
  profilePatch?: Partial<Omit<FitProfile, 'version'>>
}

/**
 * Cấu hình giả định tham khảo phục vụ trình diễn đồ án sinh viên (đã chốt ở Stage S0).
 * Không trình bày các bảng này như quy chuẩn kích cỡ chính thức theo thương hiệu/mẫu của cửa hàng.
 */
export const SIZE_ADVISOR_CONFIG = {
  topSlugs: ['ao-thun', 'ao-so-mi', 'ao-khoac'] as const,
  pantsSlugs: ['quan-jean', 'quan-tay'] as const,
  ringSlug: 'nhan',
  necklaceSlug: 'day-chuyen',
  topSizes: ['S', 'M', 'L', 'XL'] as const,
  pantsSizes: ['28', '29', '30', '31', '32'] as const,
  ranges: {
    heightCm: { min: 145, max: 195 },
    weightKg: { min: 40, max: 105 },
    waistCm: { min: 64, max: 90 },
    ringDiameterMm: { min: 12, max: 25 },
    ringCircumferenceMm: { min: 38, max: 78 },
    necklaceLengthCm: { min: 30, max: 90 },
  },
  topUpperBoundsExclusive: {
    heightCm: [162, 170, 178] as const,
    weightKg: [53, 65, 78] as const,
  },
  pantsBands: [
    { maxExclusive: 73.5, size: '28' },
    { maxExclusive: 76, size: '29' },
    { maxExclusive: 81, size: '30' },
    { maxExclusive: 84, size: '31' },
    { maxExclusive: Infinity, size: '32' },
  ] as const,
} as const

export const REFERENCE_DISCLAIMER =
  'Kết quả dựa trên bảng giả định tham khảo cho bản demo, không thay thế số đo thực tế của từng mẫu sản phẩm.'

const DECIMAL_PATTERN = /^-?\d+(?:[.,]\d+)?$/
const NECKLACE_CM_PATTERN = /^(\d+(?:[.,]\d+)?)\s*cm$/i

export interface CategoryMatch {
  category: Category
  parent: Category | null
}

export function findCategoryById(categories: readonly Category[], categoryId: number): CategoryMatch | null {
  if (!Number.isSafeInteger(categoryId) || categoryId <= 0) return null
  const byId = new Map<number, Category>()
  const parentById = new Map<number, Category | null>()

  function walk(items: readonly Category[], parent: Category | null) {
    for (const item of items) {
      byId.set(item.id, item)
      if (!parentById.has(item.id)) parentById.set(item.id, parent)
      if (item.children?.length) walk(item.children, item)
    }
  }

  walk(categories, null)
  const found = byId.get(categoryId)
  if (!found) return null
  const parent = parentById.get(categoryId) ?? (found.parentId !== null ? byId.get(found.parentId) ?? null : null)
  return { category: found, parent }
}

export function getAdvisorKindBySlug(categorySlug: string | null | undefined): SizeAdvisorKind {
  if (!categorySlug) return 'unsupported'
  const slug = categorySlug.trim().toLowerCase()
  if ((SIZE_ADVISOR_CONFIG.topSlugs as readonly string[]).includes(slug)) return 'top'
  if ((SIZE_ADVISOR_CONFIG.pantsSlugs as readonly string[]).includes(slug)) return 'pants'
  // Luồng tư vấn hiện chỉ hỗ trợ áo/quần; giữ helper và hồ sơ trang sức cũ để tương thích.
  return 'unsupported'
}

export function getAdvisorKind(categories: readonly Category[], categoryId: number): SizeAdvisorKind {
  const match = findCategoryById(categories, categoryId)
  if (!match || !match.category.isActive) return 'unsupported'
  return getAdvisorKindBySlug(match.category.slug)
}

export function normalizeSizeLabel(size: string | null | undefined): string | null {
  if (typeof size !== 'string') return null
  const trimmed = size.trim()
  return trimmed ? trimmed.toUpperCase() : null
}

export function collectVariantSizeOptions(variants: readonly PublicVariant[]): VariantSizeOption[] {
  const map = new Map<string, VariantSizeOption>()
  for (const variant of variants) {
    const normalized = normalizeSizeLabel(variant.size)
    if (!normalized || variant.size === null) continue
    const existing = map.get(normalized)
    if (!existing) {
      map.set(normalized, { label: normalized, rawSize: variant.size, inStock: variant.inStock })
    } else if (variant.inStock && !existing.inStock) {
      map.set(normalized, { label: normalized, rawSize: variant.size, inStock: true })
    }
  }
  return [...map.values()]
}

export function parseNecklaceLengthCm(sizeLabel: string | null | undefined): number | null {
  if (typeof sizeLabel !== 'string') return null
  const match = NECKLACE_CM_PATTERN.exec(sizeLabel.trim())
  if (!match) return null
  const parsed = Number(match[1].replace(',', '.'))
  const { min, max } = SIZE_ADVISOR_CONFIG.ranges.necklaceLengthCm
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) return null
  return parsed
}

function describeNecklacePlacement(lengthCm: number): string {
  if (lengthCm <= 42) return 'Minh họa tham khảo: thường nằm sát cổ hoặc ngang xương quai xanh tùy vóc dáng.'
  if (lengthCm <= 50) return 'Minh họa tham khảo: thường rơi dưới xương quai xanh, phần trên ngực tùy vóc dáng.'
  return 'Minh họa tham khảo: dáng dây dài ngang ngực tùy vóc dáng.'
}

export function getNecklaceOptions(variants: readonly PublicVariant[]): NecklaceLengthOption[] {
  return collectVariantSizeOptions(variants).map((option) => {
    const lengthCm = parseNecklaceLengthCm(option.label)
    return {
      ...option,
      lengthCm,
      placementHint: lengthCm !== null ? describeNecklacePlacement(lengthCm) : null,
    }
  })
}

export function formatDecimalMm(value: number, fractionDigits = 1): string {
  return new Intl.NumberFormat('vi-VN', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(value)
}

type ParsedNumber =
  | { ok: true; value: number }
  | { ok: false; reason: 'empty' | 'nan' | 'out_of_range' }

function parseBoundedNumber(raw: number | string | null | undefined, min: number, max: number): ParsedNumber {
  if (raw === null || raw === undefined) return { ok: false, reason: 'empty' }
  let numeric: number
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) return { ok: false, reason: 'nan' }
    numeric = raw
  } else {
    const trimmed = raw.trim()
    if (!trimmed) return { ok: false, reason: 'empty' }
    if (!DECIMAL_PATTERN.test(trimmed)) return { ok: false, reason: 'nan' }
    numeric = Number(trimmed.replace(',', '.'))
    if (!Number.isFinite(numeric)) return { ok: false, reason: 'nan' }
  }
  if (numeric < min || numeric > max) return { ok: false, reason: 'out_of_range' }
  return { ok: true, value: numeric }
}

function rangeErrorMessage(label: string, reason: 'empty' | 'nan' | 'out_of_range', min: number, max: number, unit: string): string {
  if (reason === 'empty') return `Vui lòng nhập ${label.toLowerCase()}.`
  if (reason === 'nan') return `${label} phải là số hợp lệ.`
  return `${label} hỗ trợ trong khoảng ${min}–${max} ${unit}; vui lòng chọn size thủ công nếu ngoài phạm vi này.`
}

function formatAvailableSizesSummary(options: readonly VariantSizeOption[]): string {
  if (!options.length) return 'Hiện sản phẩm chưa có nhãn size khả dụng.'
  return `Các size của mẫu này: ${options.map((item) => `${item.label}${item.inStock ? '' : ' (hết hàng)'}`).join(', ')}.`
}

function resolveSizeAgainstVariants(
  kind: SizeAdvisorKind,
  targetSize: string,
  supportedSystem: readonly string[],
  variants: readonly PublicVariant[],
  profilePatch: Partial<Omit<FitProfile, 'version'>>,
  relaxedNote?: string,
): SizeAdviceResult {
  const availableSizes = collectVariantSizeOptions(variants)
  const hasSupportedSystem = availableSizes.some((option) => supportedSystem.includes(option.label))

  if (!hasSupportedSystem) {
    return {
      kind,
      status: 'unsupported',
      recommendedSize: targetSize,
      matchedVariantSize: null,
      availableSizes,
      unsupportedReason: 'unrecognized_product_sizes',
      relaxedNote,
      profilePatch,
      disclaimer: REFERENCE_DISCLAIMER,
      message: `Bảng tham khảo gợi ý size ${targetSize}, nhưng sản phẩm này đang dùng hệ nhãn size khác. ${formatAvailableSizesSummary(availableSizes)} Hãy chọn thủ công phiên bản phù hợp.`,
    }
  }

  const matchingVariants = variants.filter((variant) => normalizeSizeLabel(variant.size) === targetSize)
  if (!matchingVariants.length) {
    return {
      kind,
      status: 'unavailable_size',
      recommendedSize: targetSize,
      matchedVariantSize: null,
      availableSizes,
      relaxedNote,
      profilePatch,
      disclaimer: REFERENCE_DISCLAIMER,
      message: `Size ${targetSize} là lựa chọn tham khảo theo số đo bạn nhập, nhưng mẫu này hiện không có size ${targetSize}. ${formatAvailableSizesSummary(availableSizes)} Vui lòng chọn thủ công.`,
    }
  }

  const inStockVariant = matchingVariants.find((variant) => variant.inStock)
  if (!inStockVariant) {
    return {
      kind,
      status: 'out_of_stock',
      recommendedSize: targetSize,
      matchedVariantSize: matchingVariants[0].size,
      availableSizes,
      relaxedNote,
      profilePatch,
      disclaimer: REFERENCE_DISCLAIMER,
      message: `Size ${targetSize} là lựa chọn tham khảo theo số đo bạn nhập, nhưng tất cả phiên bản size ${targetSize} của mẫu này hiện đã hết hàng.`,
    }
  }

  return {
    kind,
    status: 'matched',
    recommendedSize: targetSize,
    matchedVariantSize: inStockVariant.size,
    availableSizes,
    relaxedNote,
    profilePatch,
    disclaimer: REFERENCE_DISCLAIMER,
    message: `Size ${targetSize} là lựa chọn tham khảo theo thông tin bạn nhập. Hãy đối chiếu thêm kiểu dáng của mẫu này trước khi đặt mua.`,
  }
}

export interface TopAdviceInput {
  heightCm: number | string | null | undefined
  weightKg: number | string | null | undefined
  fitPreference?: FitPreference | string | null
}

export function adviseTopSize(input: TopAdviceInput, variants: readonly PublicVariant[]): SizeAdviceResult {
  const availableSizes = collectVariantSizeOptions(variants)
  const fieldErrors: SizeFieldErrors = {}
  const { heightCm: hRange, weightKg: wRange } = SIZE_ADVISOR_CONFIG.ranges

  const parsedHeight = parseBoundedNumber(input.heightCm, hRange.min, hRange.max)
  if (!parsedHeight.ok) {
    fieldErrors.heightCm = rangeErrorMessage('Chiều cao', parsedHeight.reason, hRange.min, hRange.max, 'cm')
  }

  const parsedWeight = parseBoundedNumber(input.weightKg, wRange.min, wRange.max)
  if (!parsedWeight.ok) {
    fieldErrors.weightKg = rangeErrorMessage('Cân nặng', parsedWeight.reason, wRange.min, wRange.max, 'kg')
  }

  const rawPref = input.fitPreference ?? 'regular'
  const fitPreference: FitPreference | null = rawPref === 'regular' || rawPref === 'relaxed' ? rawPref : null
  if (!fitPreference) {
    fieldErrors.fitPreference = 'Sở thích mặc không hợp lệ.'
  }

  if (!parsedHeight.ok || !parsedWeight.ok || !fitPreference) {
    return {
      kind: 'top',
      status: 'invalid_input',
      recommendedSize: null,
      matchedVariantSize: null,
      availableSizes,
      fieldErrors,
      disclaimer: REFERENCE_DISCLAIMER,
      message: Object.values(fieldErrors)[0] ?? 'Thông tin số đo áo chưa hợp lệ.',
    }
  }

  const [hS, hM, hL] = SIZE_ADVISOR_CONFIG.topUpperBoundsExclusive.heightCm
  const [wS, wM, wL] = SIZE_ADVISOR_CONFIG.topUpperBoundsExclusive.weightKg
  const heightIdx = parsedHeight.value < hS ? 0 : parsedHeight.value < hM ? 1 : parsedHeight.value < hL ? 2 : 3
  const weightIdx = parsedWeight.value < wS ? 0 : parsedWeight.value < wM ? 1 : parsedWeight.value < wL ? 2 : 3
  const baseIdx = Math.max(heightIdx, weightIdx)
  const profilePatch: Partial<Omit<FitProfile, 'version'>> = {
    heightCm: parsedHeight.value,
    weightKg: parsedWeight.value,
    fitPreference,
  }

  if (fitPreference === 'relaxed' && baseIdx >= SIZE_ADVISOR_CONFIG.topSizes.length - 1) {
    return {
      kind: 'top',
      status: 'unsupported',
      recommendedSize: null,
      matchedVariantSize: null,
      availableSizes,
      unsupportedReason: 'exceeds_relaxed_table',
      profilePatch,
      disclaimer: REFERENCE_DISCLAIMER,
      message: `Số đo cơ sở tương ứng mức XL (mức tối đa trong bảng tham khảo demo), nên chưa có bậc rộng hơn khi chọn mặc rộng thoải mái. ${formatAvailableSizesSummary(availableSizes)} Vui lòng chọn thủ công.`,
    }
  }

  const targetIdx = fitPreference === 'relaxed' ? baseIdx + 1 : baseIdx
  const targetSize = SIZE_ADVISOR_CONFIG.topSizes[targetIdx]
  const relaxedNote =
    fitPreference === 'relaxed'
      ? `Đã tăng 1 bậc từ ${SIZE_ADVISOR_CONFIG.topSizes[baseIdx]} lên ${targetSize} theo sở thích mặc rộng thoải mái.`
      : undefined

  return resolveSizeAgainstVariants(
    'top',
    targetSize,
    SIZE_ADVISOR_CONFIG.topSizes,
    variants,
    profilePatch,
    relaxedNote,
  )
}

export interface PantsAdviceInput {
  waistCm: number | string | null | undefined
}

export function advisePantsSize(input: PantsAdviceInput, variants: readonly PublicVariant[]): SizeAdviceResult {
  const availableSizes = collectVariantSizeOptions(variants)
  const { min, max } = SIZE_ADVISOR_CONFIG.ranges.waistCm
  const parsedWaist = parseBoundedNumber(input.waistCm, min, max)

  if (!parsedWaist.ok) {
    const error = rangeErrorMessage('Vòng eo', parsedWaist.reason, min, max, 'cm')
    return {
      kind: 'pants',
      status: 'invalid_input',
      recommendedSize: null,
      matchedVariantSize: null,
      availableSizes,
      fieldErrors: { waistCm: error },
      disclaimer: REFERENCE_DISCLAIMER,
      message: error,
    }
  }

  const band = SIZE_ADVISOR_CONFIG.pantsBands.find((item) => parsedWaist.value < item.maxExclusive)
  const targetSize = band ? band.size : '32'

  return resolveSizeAgainstVariants(
    'pants',
    targetSize,
    SIZE_ADVISOR_CONFIG.pantsSizes,
    variants,
    { waistCm: parsedWaist.value },
  )
}

export type RingInputMode = 'diameter' | 'circumference'

export interface RingAdviceInput {
  mode: RingInputMode
  valueMm: number | string | null | undefined
}

export function adviseRingSize(input: RingAdviceInput, variants: readonly PublicVariant[]): SizeAdviceResult {
  const availableSizes = collectVariantSizeOptions(variants)
  if (input.mode !== 'diameter' && input.mode !== 'circumference') {
    return {
      kind: 'ring',
      status: 'invalid_input',
      recommendedSize: null,
      matchedVariantSize: null,
      availableSizes,
      fieldErrors: { ringValueMm: 'Chế độ đo nhẫn không hợp lệ.' },
      disclaimer: REFERENCE_DISCLAIMER,
      message: 'Chế độ đo nhẫn không hợp lệ.',
    }
  }

  const range =
    input.mode === 'diameter'
      ? SIZE_ADVISOR_CONFIG.ranges.ringDiameterMm
      : SIZE_ADVISOR_CONFIG.ranges.ringCircumferenceMm
  const label = input.mode === 'diameter' ? 'Đường kính lòng nhẫn' : 'Chu vi ngón tay'
  const parsed = parseBoundedNumber(input.valueMm, range.min, range.max)

  if (!parsed.ok) {
    const error = rangeErrorMessage(label, parsed.reason, range.min, range.max, 'mm')
    return {
      kind: 'ring',
      status: 'invalid_input',
      recommendedSize: null,
      matchedVariantSize: null,
      availableSizes,
      fieldErrors: { ringValueMm: error },
      disclaimer: REFERENCE_DISCLAIMER,
      message: error,
    }
  }

  // Giữ đầy đủ số thực trong tính toán (C / Math.PI), không làm tròn sớm về số nguyên.
  const diameterMm = input.mode === 'diameter' ? parsed.value : parsed.value / Math.PI
  const circumferenceMm = input.mode === 'circumference' ? parsed.value : parsed.value * Math.PI

  return {
    kind: 'ring',
    status: 'unsupported',
    recommendedSize: null,
    matchedVariantSize: null,
    availableSizes,
    unsupportedReason: 'ring_unit_unconfirmed',
    ringMeasurement: { diameterMm, circumferenceMm },
    profilePatch: { ringDiameterMm: diameterMm },
    disclaimer: REFERENCE_DISCLAIMER,
    message: `Số đo quy đổi: đường kính lòng trong khoảng ${formatDecimalMm(diameterMm)} mm (chu vi khoảng ${formatDecimalMm(circumferenceMm)} mm). Do nhãn size nhẫn của sản phẩm chưa gắn đơn vị quy chuẩn thống nhất, vui lòng đối chiếu và chọn thủ công trong danh sách size đang bán. ${formatAvailableSizesSummary(availableSizes)}`,
  }
}

export interface NecklaceAdviceInput {
  selectedSize?: string | null
  lengthCm?: number | string | null
}

export function adviseNecklaceSize(input: NecklaceAdviceInput, variants: readonly PublicVariant[]): SizeAdviceResult {
  const availableSizes = collectVariantSizeOptions(variants)
  const necklaceOptions = getNecklaceOptions(variants)
  const normalizedSelected = normalizeSizeLabel(input.selectedSize)

  let matchedOption: NecklaceLengthOption | undefined
  let requestedLabel: string | null = null
  let profilePatch: Partial<Omit<FitProfile, 'version'>> | undefined

  if (normalizedSelected) {
    requestedLabel = normalizedSelected
    matchedOption = necklaceOptions.find((option) => option.label === normalizedSelected)
    const parsedCm = matchedOption?.lengthCm ?? parseNecklaceLengthCm(normalizedSelected)
    if (parsedCm !== null) profilePatch = { necklaceLengthCm: parsedCm }
  } else if (input.lengthCm !== undefined && input.lengthCm !== null && String(input.lengthCm).trim() !== '') {
    const { min, max } = SIZE_ADVISOR_CONFIG.ranges.necklaceLengthCm
    const parsedLength = parseBoundedNumber(input.lengthCm, min, max)
    if (!parsedLength.ok) {
      const error = rangeErrorMessage('Chiều dài dây chuyền', parsedLength.reason, min, max, 'cm')
      return {
        kind: 'necklace',
        status: 'invalid_input',
        recommendedSize: null,
        matchedVariantSize: null,
        availableSizes,
        fieldErrors: { necklaceSize: error },
        disclaimer: REFERENCE_DISCLAIMER,
        message: error,
      }
    }
    requestedLabel = `${parsedLength.value}CM`
    profilePatch = { necklaceLengthCm: parsedLength.value }
    matchedOption = necklaceOptions.find(
      (option) => option.lengthCm !== null && Math.abs(option.lengthCm - parsedLength.value) < 1e-6,
    )
  } else {
    const error = 'Vui lòng chọn chiều dài dây chuyền mong muốn.'
    return {
      kind: 'necklace',
      status: 'invalid_input',
      recommendedSize: null,
      matchedVariantSize: null,
      availableSizes,
      fieldErrors: { necklaceSize: error },
      disclaimer: REFERENCE_DISCLAIMER,
      message: error,
    }
  }

  if (!matchedOption) {
    return {
      kind: 'necklace',
      status: 'unavailable_size',
      recommendedSize: requestedLabel,
      matchedVariantSize: null,
      availableSizes,
      profilePatch,
      disclaimer: REFERENCE_DISCLAIMER,
      message: `Mẫu dây chuyền này hiện không có chiều dài ${requestedLabel}. ${formatAvailableSizesSummary(availableSizes)} Vui lòng chọn chiều dài đang bán.`,
    }
  }

  const matchingVariants = variants.filter((variant) => normalizeSizeLabel(variant.size) === matchedOption.label)
  const inStockVariant = matchingVariants.find((variant) => variant.inStock)
  const hintSuffix = matchedOption.placementHint ? ` ${matchedOption.placementHint}` : ''

  if (!inStockVariant) {
    return {
      kind: 'necklace',
      status: 'out_of_stock',
      recommendedSize: matchedOption.label,
      matchedVariantSize: matchedOption.rawSize,
      availableSizes,
      profilePatch,
      disclaimer: REFERENCE_DISCLAIMER,
      message: `Chiều dài ${matchedOption.label} hiện đã hết hàng ở tất cả phiên bản của mẫu này.${hintSuffix}`,
    }
  }

  return {
    kind: 'necklace',
    status: 'matched',
    recommendedSize: matchedOption.label,
    matchedVariantSize: inStockVariant.size,
    availableSizes,
    profilePatch,
    disclaimer: REFERENCE_DISCLAIMER,
    message: `Đã chọn chiều dài dây chuyền ${matchedOption.label}.${hintSuffix}`,
  }
}

export function adviseUnsupportedCategory(variants: readonly PublicVariant[], categoryName?: string): SizeAdviceResult {
  const availableSizes = collectVariantSizeOptions(variants)
  const subject = categoryName?.trim() ? `Danh mục “${categoryName.trim()}”` : 'Sản phẩm này'
  return {
    kind: 'unsupported',
    status: 'unsupported',
    recommendedSize: null,
    matchedVariantSize: null,
    availableSizes,
    unsupportedReason: 'category_not_supported',
    disclaimer: REFERENCE_DISCLAIMER,
    message: `${subject} chưa áp dụng công thức tư vấn tự động theo số đo cơ thể. ${formatAvailableSizesSummary(availableSizes)} Vui lòng chọn phiên bản thủ công.`,
  }
}

export function adviseProductFromProfile(
  kind: SizeAdvisorKind,
  variants: readonly PublicVariant[],
  profile: FitProfile | null | undefined,
): SizeAdviceResult | null {
  if (!profile) return null
  if (kind !== 'top' && kind !== 'pants') return adviseUnsupportedCategory(variants)
  if (kind === 'top' && profile.heightCm !== undefined && profile.weightKg !== undefined) {
    return adviseTopSize(
      {
        heightCm: profile.heightCm,
        weightKg: profile.weightKg,
        fitPreference: profile.fitPreference ?? 'regular',
      },
      variants,
    )
  }
  if (kind === 'pants' && profile.waistCm !== undefined) {
    return advisePantsSize({ waistCm: profile.waistCm }, variants)
  }
  return null
}

function getDefaultStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null
  } catch {
    return null
  }
}

function isValidNumberInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max
}

export function validateFitProfileObject(candidate: unknown): FitProfile | null {
  if (typeof candidate !== 'object' || candidate === null || Array.isArray(candidate)) return null
  const record = candidate as Record<string, unknown>
  if (record.version !== 1) return null

  const { ranges } = SIZE_ADVISOR_CONFIG
  const next: FitProfile = { version: 1 }
  let hasMeasurement = false

  if (record.heightCm !== undefined || record.weightKg !== undefined) {
    if (
      !isValidNumberInRange(record.heightCm, ranges.heightCm.min, ranges.heightCm.max) ||
      !isValidNumberInRange(record.weightKg, ranges.weightKg.min, ranges.weightKg.max)
    ) {
      return null
    }
    next.heightCm = record.heightCm
    next.weightKg = record.weightKg
    hasMeasurement = true
  }

  if (record.fitPreference !== undefined) {
    if (record.fitPreference !== 'regular' && record.fitPreference !== 'relaxed') return null
    next.fitPreference = record.fitPreference
  }

  if (record.waistCm !== undefined) {
    if (!isValidNumberInRange(record.waistCm, ranges.waistCm.min, ranges.waistCm.max)) return null
    next.waistCm = record.waistCm
    hasMeasurement = true
  }

  if (record.ringDiameterMm !== undefined) {
    if (!isValidNumberInRange(record.ringDiameterMm, ranges.ringDiameterMm.min, ranges.ringDiameterMm.max)) return null
    next.ringDiameterMm = record.ringDiameterMm
    hasMeasurement = true
  }

  if (record.necklaceLengthCm !== undefined) {
    if (!isValidNumberInRange(record.necklaceLengthCm, ranges.necklaceLengthCm.min, ranges.necklaceLengthCm.max)) {
      return null
    }
    next.necklaceLengthCm = record.necklaceLengthCm
    hasMeasurement = true
  }

  return hasMeasurement ? next : null
}

export function loadFitProfile(storage: Storage | null = getDefaultStorage()): FitProfile | null {
  if (!storage) return null
  try {
    const raw = storage.getItem(FIT_PROFILE_STORAGE_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    return validateFitProfileObject(parsed)
  } catch {
    return null
  }
}

export interface SaveFitProfileResult {
  ok: boolean
  profile: FitProfile | null
  error?: string
}

export function saveFitProfile(
  patch: Partial<Omit<FitProfile, 'version'>>,
  storage: Storage | null = getDefaultStorage(),
): SaveFitProfileResult {
  const current = loadFitProfile(storage)
  const mergedCandidate: Record<string, unknown> = {
    version: 1,
    ...(current ?? {}),
    ...patch,
  }
  const validated = validateFitProfileObject(mergedCandidate)
  if (!validated) {
    return {
      ok: false,
      profile: current,
      error: 'Số đo chưa hợp lệ nên không thể lưu vào thiết bị.',
    }
  }
  if (!storage) {
    return {
      ok: false,
      profile: validated,
      error: 'Trình duyệt hiện không cho phép lưu thông tin trên thiết bị này.',
    }
  }
  try {
    storage.setItem(FIT_PROFILE_STORAGE_KEY, JSON.stringify(validated))
    return { ok: true, profile: validated }
  } catch {
    return {
      ok: false,
      profile: validated,
      error: 'Không lưu được thông tin trên thiết bị này, nhưng bạn vẫn có thể áp dụng kết quả hiện tại.',
    }
  }
}

export function clearFitProfile(storage: Storage | null = getDefaultStorage()): boolean {
  if (!storage) return false
  try {
    storage.removeItem(FIT_PROFILE_STORAGE_KEY)
    return true
  } catch {
    return false
  }
}
