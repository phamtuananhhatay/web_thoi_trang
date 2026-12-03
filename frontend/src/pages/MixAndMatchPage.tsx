import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { isCancel } from 'axios'
import { Link, useLocation, useNavigate, useOutletContext, useSearchParams } from 'react-router'
import { getCategories, getProduct, getProducts } from '../api/catalog'
import { OutfitSlot } from '../components/studio/OutfitSlot'
import { WardrobeSelector } from '../components/studio/WardrobeSelector'
import type { WardrobeSlotState } from '../components/studio/WardrobeSelector'
import { Button } from '../components/ui/Button'
import { ErrorState, LoadingState } from '../components/ui/DataState'
import { Input } from '../components/ui/Input'
import { useCart } from '../contexts/CartContext'
import { useAuth } from '../contexts/useAuth'
import type { CategoryData } from '../hooks/useCategories'
import type { AddManyResult } from '../types/cart'
import type { Category, PublicProduct } from '../types/catalog'
import { toApiError } from '../utils/api-error'
import {
  STUDIO_SLOT_KEYS,
  STUDIO_SLOTS,
  applyProductToOutfit,
  buildOutfitBatchItems,
  buildShareableOutfitUrl,
  classifyProductSlot,
  computeOutfitSummary,
  createEmptyOutfit,
  createEmptySlotErrors,
  findRootCategories,
  hasInStockVariant,
  parseOutfitSearchParams,
  removeOutfitSlot,
  resolveHydratedOutfit,
  serializeOutfitSearchParams,
  suggestRandomOutfit,
  updateOutfitSlotVariant,
} from '../utils/mix-match'
import type {
  OutfitSlots,
  ProductFetchFailure,
  SlotErrorMap,
  StudioRootSlug,
  StudioSlotKey,
} from '../utils/mix-match'
import { getReturnPath } from '../utils/return-path'
import { loadFitProfile } from '../utils/size-advisor'

const currency = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' })
const formatCurrency = (amount: number) => currency.format(amount)

type BatchUiFeedback =
  | { kind: 'result'; result: AddManyResult }
  | { kind: 'pre_send_error'; message: string }

interface LoadedRootGroup {
  categoryId: number | null
  attempt: number
  status: 'loading' | 'error' | 'ready'
  errorMessage?: string
  items: PublicProduct[]
  truncated: boolean
}

function useRootGroupProducts(rootCategory: Category | undefined, ready: boolean) {
  const [loaded, setLoaded] = useState<LoadedRootGroup>({
    categoryId: null,
    attempt: 0,
    status: 'loading',
    items: [],
    truncated: false,
  })
  const [attempt, setAttempt] = useState(0)
  const seqRef = useRef(0)

  useEffect(() => {
    if (!ready || !rootCategory) return
    const controller = new AbortController()
    const seq = ++seqRef.current

    getProducts({ categoryId: rootCategory.id, page: 0, pageSize: 50 }, controller.signal)
      .then((pageData) => {
        if (controller.signal.aborted || seqRef.current !== seq) return
        setLoaded({
          categoryId: rootCategory.id,
          attempt,
          status: 'ready',
          items: pageData.items,
          truncated: !pageData.last,
        })
      })
      .catch((failure: unknown) => {
        if (controller.signal.aborted || seqRef.current !== seq) return
        setLoaded((prev) => ({
          categoryId: rootCategory.id,
          attempt,
          status: 'error',
          errorMessage: toApiError(failure).message,
          items: prev.categoryId === rootCategory.id ? prev.items : [],
          truncated: prev.categoryId === rootCategory.id ? prev.truncated : false,
        }))
      })

    return () => controller.abort()
  }, [ready, rootCategory, attempt])

  const retry = useCallback(() => {
    setLoaded((prev) => ({ ...prev, status: 'loading', errorMessage: undefined }))
    setAttempt((value) => value + 1)
  }, [])

  if (!ready) return { status: 'loading' as const, errorMessage: undefined, items: [] as PublicProduct[], truncated: false, retry }
  if (!rootCategory) return { status: 'ready' as const, errorMessage: undefined, items: [] as PublicProduct[], truncated: false, retry }
  if (loaded.categoryId !== rootCategory.id || loaded.attempt !== attempt) {
    return { status: 'loading' as const, errorMessage: undefined, items: [] as PublicProduct[], truncated: false, retry }
  }
  return {
    status: loaded.status,
    errorMessage: loaded.errorMessage,
    items: loaded.items,
    truncated: loaded.truncated,
    retry,
  }
}

function BatchFeedbackAlert({ feedback }: { feedback: BatchUiFeedback }) {
  if (feedback.kind === 'pre_send_error') {
    return (
      <div role="alert" className="space-y-2 border border-red-200 bg-red-50 p-4 text-sm text-red-900">
        <p>{feedback.message}</p>
      </div>
    )
  }

  const { result } = feedback
  const formatEntryList = (entries: readonly { variantId: number; label?: string }[]) =>
    entries.map((item) => item.label ?? `SKU #${item.variantId}`).join(', ')

  if (result.status === 'all_succeeded') {
    const totalAdded = result.confirmed.reduce((sum, item) => sum + item.quantity, 0)
    return (
      <div role="status" className="space-y-2 border border-green-300 bg-green-50 p-4 text-sm text-green-900">
        <p className="font-medium">Đã thêm {totalAdded} món vào giỏ hàng.</p>
        <p>
          <Link to="/cart" className="font-medium underline">
            Xem giỏ hàng
          </Link>
        </p>
      </div>
    )
  }

  if (result.status === 'partial_error' && result.failed) {
    return (
      <div role="alert" className="space-y-2 border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
        <p className="font-medium">Chỉ thêm được một phần bộ phối vào giỏ hàng.</p>
        {result.confirmed.length > 0 && (
          <p>
            <strong>Đã thêm vào giỏ:</strong> {formatEntryList(result.confirmed)}.
          </p>
        )}
        <p className="text-red-900">
          <strong>Món gặp lỗi:</strong> {result.failed.label ?? `SKU #${result.failed.variantId}`} — {result.failed.message}
        </p>
        {result.notSent.length > 0 && (
          <p>
            <strong>Chưa gửi yêu cầu:</strong> {formatEntryList(result.notSent)}.
          </p>
        )}
        {!result.cartSynced && (
          <p className="text-red-900">
            Chưa tải lại được giỏ hàng sau lỗi. Vui lòng kiểm tra lại giỏ hàng trước khi thêm tiếp.
          </p>
        )}
        <p>
          <Link to="/cart" className="font-medium underline">
            Mở giỏ hàng kiểm tra
          </Link>
        </p>
      </div>
    )
  }

  if (result.status === 'uncertain' && result.uncertain) {
    return (
      <div role="alert" className="space-y-2 border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
        <p className="font-medium">Chưa xác nhận đầy đủ kết quả thêm vào giỏ hàng.</p>
        {result.confirmed.length > 0 && (
          <p>
            <strong>Đã xác nhận thêm:</strong> {formatEntryList(result.confirmed)}.
          </p>
        )}
        <p className="text-red-900">
          <strong>Chưa xác nhận kết quả:</strong> {result.uncertain.label ?? `SKU #${result.uncertain.variantId}`} —{' '}
          {result.uncertain.message}
        </p>
        {result.notSent.length > 0 && (
          <p>
            <strong>Đã dừng, chưa gửi:</strong> {formatEntryList(result.notSent)}.
          </p>
        )}
        <p>
          Hệ thống không tự gửi lại để tránh cộng dồn trùng lặp. Hãy kiểm tra giỏ hàng thực tế trước khi thao tác tiếp.
        </p>
        <p>
          <Link to="/cart" className="font-medium underline">
            Kiểm tra giỏ hàng ngay
          </Link>
        </p>
      </div>
    )
  }

  return (
    <div role="alert" className="space-y-2 border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
      <p>Phiên đăng nhập đã thay đổi trong lúc thêm bộ phối nên đã dừng gửi các món còn lại.</p>
      {result.confirmed.length > 0 && (
        <p>
          <strong>Đã xác nhận trước khi đổi phiên:</strong> {formatEntryList(result.confirmed)}.
        </p>
      )}
    </div>
  )
}

export function MixAndMatchPage() {
  const outletCatalog = useOutletContext<CategoryData | undefined>()
  const { state: auth, retrySession } = useAuth()
  const cart = useCart()
  const location = useLocation()
  const navigate = useNavigate()
  const [, setSearchParams] = useSearchParams()

  const aliveRef = useRef(false)
  useEffect(() => {
    aliveRef.current = true
    return () => {
      aliveRef.current = false
    }
  }, [])

  const [fallbackCategories, setFallbackCategories] = useState<Category[]>([])
  const [fallbackLoading, setFallbackLoading] = useState(!outletCatalog)
  const [fallbackError, setFallbackError] = useState('')
  const [fallbackAttempt, setFallbackAttempt] = useState(0)

  useEffect(() => {
    if (outletCatalog) return
    const controller = new AbortController()
    getCategories(controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) {
          setFallbackCategories(items.filter((item) => item.isActive))
          setFallbackLoading(false)
        }
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) {
          setFallbackError(toApiError(failure).message)
          setFallbackLoading(false)
        }
      })
    return () => controller.abort()
  }, [outletCatalog, fallbackAttempt])

  const categories = outletCatalog ? outletCatalog.categories : fallbackCategories
  const categoriesLoading = outletCatalog ? outletCatalog.loading : fallbackLoading
  const categoriesError = outletCatalog ? outletCatalog.error : fallbackError
  const retryCategories = useCallback(() => {
    if (outletCatalog) {
      outletCatalog.retry()
    } else {
      setFallbackError('')
      setFallbackLoading(true)
      setFallbackAttempt((value) => value + 1)
    }
  }, [outletCatalog])

  const rootCategories = useMemo(() => findRootCategories(categories), [categories])
  const categoriesReady = !categoriesLoading && !categoriesError

  const clothingGroup = useRootGroupProducts(rootCategories['quan-ao'], categoriesReady)
  const jewelryGroup = useRootGroupProducts(rootCategories['trang-suc'], categoriesReady)
  const accessoryGroup = useRootGroupProducts(rootCategories['phu-kien'], categoriesReady)

  const groupsBySlug = useMemo(
    () => ({
      'quan-ao': clothingGroup,
      'trang-suc': jewelryGroup,
      'phu-kien': accessoryGroup,
    }),
    [clothingGroup, jewelryGroup, accessoryGroup],
  )

  const knownProductsRef = useRef<Map<number, PublicProduct>>(new Map())
  useEffect(() => {
    const map = new Map<number, PublicProduct>()
    for (const item of clothingGroup.items) map.set(item.id, item)
    for (const item of jewelryGroup.items) map.set(item.id, item)
    for (const item of accessoryGroup.items) map.set(item.id, item)
    knownProductsRef.current = map
  }, [clothingGroup.items, jewelryGroup.items, accessoryGroup.items])

  const [activeSlot, setActiveSlot] = useState<StudioSlotKey>('top')
  const [outfit, setOutfit] = useState<OutfitSlots>(() => createEmptyOutfit())
  const outfitRef = useRef<OutfitSlots>(outfit)
  const [slotErrors, setSlotErrors] = useState<SlotErrorMap>(() => createEmptySlotErrors())
  const [hydrating, setHydrating] = useState(() => parseOutfitSearchParams(new URLSearchParams(location.search)).mode !== 'empty')
  const [boardNotice, setBoardNotice] = useState<string | null>(null)
  const [boardError, setBoardError] = useState<string | null>(null)
  const [shareStatus, setShareStatus] = useState<string | null>(null)
  const [manualShareUrl, setManualShareUrl] = useState<string | null>(null)
  const [addingBatch, setAddingBatch] = useState(false)
  const [batchFeedback, setBatchFeedback] = useState<BatchUiFeedback | null>(null)
  const addingBatchRef = useRef(false)

  const lastSyncedSearchRef = useRef<string | null>(null)
  const hydrationEpochRef = useRef(0)
  const hydrationAbortRef = useRef<AbortController | null>(null)
  const hydratingInFlightRef = useRef(false)
  const userTouchedSlotsRef = useRef<Set<StudioSlotKey>>(new Set())

  const syncUrlFromOutfit = useCallback(
    (nextOutfit: OutfitSlots) => {
      const nextParams = serializeOutfitSearchParams(nextOutfit)
      const query = nextParams.toString()
      const nextSearch = query ? `?${query}` : ''
      lastSyncedSearchRef.current = nextSearch
      setSearchParams(nextParams, { replace: true })
    },
    [setSearchParams],
  )

  useEffect(() => {
    if (!categoriesReady) return
    if (location.search === lastSyncedSearchRef.current) return

    const parsed = parseOutfitSearchParams(new URLSearchParams(location.search))
    if (parsed.mode === 'empty') {
      const hadPreviousSync = lastSyncedSearchRef.current !== null
      lastSyncedSearchRef.current = location.search
      if (!hadPreviousSync) return
      hydrationAbortRef.current?.abort()
      const resetEpoch = ++hydrationEpochRef.current
      hydratingInFlightRef.current = false
      void Promise.resolve().then(() => {
        if (hydrationEpochRef.current !== resetEpoch) return
        const emptyOutfit = createEmptyOutfit()
        outfitRef.current = emptyOutfit
        setOutfit(emptyOutfit)
        setSlotErrors(createEmptySlotErrors())
        setBoardNotice(null)
        setBoardError(null)
        setShareStatus(null)
        setManualShareUrl(null)
        setBatchFeedback(null)
        setHydrating(false)
      })
      return
    }

    hydrationAbortRef.current?.abort()
    const controller = new AbortController()
    hydrationAbortRef.current = controller
    const epoch = ++hydrationEpochRef.current
    hydratingInFlightRef.current = true
    userTouchedSlotsRef.current.clear()

    async function runHydration() {
      await Promise.resolve()
      if (controller.signal.aborted || hydrationEpochRef.current !== epoch) return
      setHydrating(true)

      const productsById = new Map<number, PublicProduct>(knownProductsRef.current)
      const failuresById = new Map<number, ProductFetchFailure>()
      const missingIds = parsed.requiredProductIds.filter((id) => !productsById.has(id))

      await Promise.all(
        missingIds.map(async (id) => {
          try {
            const detail = await getProduct(id, controller.signal)
            productsById.set(id, detail)
          } catch (failure: unknown) {
            if (controller.signal.aborted) return
            const apiError = toApiError(failure)
            failuresById.set(id, { status: apiError.status, message: apiError.message })
          }
        }),
      )

      if (controller.signal.aborted || hydrationEpochRef.current !== epoch) return

      const resolved = resolveHydratedOutfit(
        parsed,
        categories,
        productsById,
        failuresById,
        loadFitProfile(),
      )

      const touched = userTouchedSlotsRef.current
      const mergedOutfit: OutfitSlots = { ...outfitRef.current }
      for (const key of STUDIO_SLOT_KEYS) {
        if (!touched.has(key)) {
          mergedOutfit[key] = resolved.slots[key]
        }
      }

      outfitRef.current = mergedOutfit
      setOutfit(mergedOutfit)

      setSlotErrors((prev) => {
        const next = { ...prev }
        for (const key of STUDIO_SLOT_KEYS) {
          if (!touched.has(key)) next[key] = resolved.slotErrors[key]
        }
        return next
      })

      if (resolved.seedAppliedSlot && !touched.has(resolved.seedAppliedSlot)) {
        setActiveSlot(resolved.seedAppliedSlot)
      }
      if (resolved.boardError && touched.size === 0) {
        setBoardError(resolved.boardError)
      }

      hydratingInFlightRef.current = false
      setHydrating(false)

      if (resolved.normalizeSeedUrl || touched.size > 0) {
        syncUrlFromOutfit(mergedOutfit)
      } else {
        lastSyncedSearchRef.current = location.search
      }
    }

    void runHydration()
    return () => {
      hydratingInFlightRef.current = false
      controller.abort()
    }
  }, [categoriesReady, categories, location.search, syncUrlFromOutfit])

  const slotStates = useMemo<Record<StudioSlotKey, WardrobeSlotState>>(() => {
    const result = {} as Record<StudioSlotKey, WardrobeSlotState>
    for (const meta of STUDIO_SLOTS) {
      const group = groupsBySlug[meta.rootSlug]
      if (group.status === 'loading') {
        result[meta.key] = { status: 'loading', products: [], truncated: false }
      } else if (group.status === 'error') {
        result[meta.key] = {
          status: 'error',
          errorMessage: group.errorMessage,
          products: [],
          truncated: false,
        }
      } else {
        const filtered = group.items.filter(
          (product) => classifyProductSlot(categories, product.categoryId)?.slot === meta.key,
        )
        result[meta.key] = {
          status: 'ready',
          products: filtered,
          truncated: group.truncated,
        }
      }
    }
    return result
  }, [groupsBySlug, categories])

  const anyCatalogInStock = useMemo(
    () => STUDIO_SLOTS.some((meta) => slotStates[meta.key].products.some(hasInStockVariant)),
    [slotStates],
  )
  const anyWardrobeLoading =
    clothingGroup.status === 'loading' ||
    jewelryGroup.status === 'loading' ||
    accessoryGroup.status === 'loading'

  function commitSlotEdit(nextOutfit: OutfitSlots, touchedSlots: readonly StudioSlotKey[]) {
    for (const slot of touchedSlots) {
      userTouchedSlotsRef.current.add(slot)
    }
    outfitRef.current = nextOutfit
    setOutfit(nextOutfit)
    setSlotErrors((prev) => {
      const next = { ...prev }
      for (const slot of touchedSlots) next[slot] = null
      return next
    })
    setShareStatus(null)
    setManualShareUrl(null)
    setBatchFeedback(null)
    if (!hydratingInFlightRef.current) {
      syncUrlFromOutfit(nextOutfit)
    }
  }

  function handleSelectProduct(product: PublicProduct) {
    // Đọc hồ sơ tại thời điểm chọn món mới; cập nhật hồ sơ sau đó không ghi đè lựa chọn đã có.
    const currentProfile = loadFitProfile()
    const outcome = applyProductToOutfit(outfitRef.current, categories, product, currentProfile)
    setBoardNotice(outcome.notice)
    setBoardError(outcome.error)
    if (outcome.appliedSlot) {
      const touched: StudioSlotKey[] = outcome.clearedBottomForDress
        ? [outcome.appliedSlot, 'bottom']
        : [outcome.appliedSlot]
      commitSlotEdit(outcome.slots, touched)
    }
  }

  function handleChangeVariant(slot: StudioSlotKey, variantId: number | null) {
    const nextOutfit = updateOutfitSlotVariant(outfitRef.current, slot, variantId)
    setBoardNotice(null)
    setBoardError(null)
    commitSlotEdit(nextOutfit, [slot])
  }

  function handleRemoveSlot(slot: StudioSlotKey) {
    const nextOutfit = removeOutfitSlot(outfitRef.current, slot)
    setBoardNotice(null)
    setBoardError(null)
    commitSlotEdit(nextOutfit, [slot])
  }

  function handleSuggestOutfit() {
    hydrationAbortRef.current?.abort()
    hydrationEpochRef.current += 1
    hydratingInFlightRef.current = false
    setHydrating(false)

    const productsBySlot: Record<StudioSlotKey, readonly PublicProduct[]> = {
      top: slotStates.top.products,
      bottom: slotStates.bottom.products,
      jewelry: slotStates.jewelry.products,
      accessory: slotStates.accessory.products,
    }
    const suggestion = suggestRandomOutfit(productsBySlot, categories, loadFitProfile(), {
      currentTopId: outfitRef.current.top?.product.id ?? null,
    })

    outfitRef.current = suggestion.slots
    setOutfit(suggestion.slots)
    setSlotErrors(createEmptySlotErrors())
    setBoardError(suggestion.hasItems ? null : suggestion.explanation)
    setBoardNotice(suggestion.hasItems ? suggestion.explanation : null)
    setShareStatus(null)
    setManualShareUrl(null)
    setBatchFeedback(null)
    syncUrlFromOutfit(suggestion.slots)
  }

  async function handleCopyShareLink() {
    syncUrlFromOutfit(outfitRef.current)
    const shareUrl = buildShareableOutfitUrl(outfitRef.current)
    setShareStatus(null)
    setManualShareUrl(null)

    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error('Clipboard unavailable')
      }
      await navigator.clipboard.writeText(shareUrl)
      setShareStatus('Đã sao chép liên kết bản phối vào bộ nhớ tạm.')
    } catch {
      setManualShareUrl(shareUrl)
      setShareStatus('Trình duyệt không cho phép sao chép tự động. Hãy sao chép đường dẫn bên dưới.')
    }
  }

  function handleLoginForCart() {
    // Nếu đang khôi phục từ liên kết mà chưa chỉnh tay, giữ nguyên query gốc trên URL để không làm mất bản phối.
    let rawPath: string
    if (hydratingInFlightRef.current && userTouchedSlotsRef.current.size === 0 && location.search) {
      rawPath = `${location.pathname}${location.search}`
    } else {
      syncUrlFromOutfit(outfitRef.current)
      const outfitQuery = serializeOutfitSearchParams(outfitRef.current).toString()
      rawPath = outfitQuery ? `${location.pathname}?${outfitQuery}` : location.pathname
    }
    const safeReturnTo = getReturnPath(rawPath)
    const loginParams = new URLSearchParams({ returnTo: safeReturnTo })
    navigate(`/login?${loginParams.toString()}`)
  }

  async function refreshFailedSlotProduct(failedVariantId: number) {
    const affectedSlots = STUDIO_SLOTS.filter((meta) => {
      const entry = outfitRef.current[meta.key]
      return entry?.product.variants.some((variant) => variant.id === failedVariantId)
    })
    if (!affectedSlots.length) return

    for (const meta of affectedSlots) {
      const entry = outfitRef.current[meta.key]
      if (!entry) continue
      try {
        const freshProduct = await getProduct(entry.product.id)
        if (!aliveRef.current) return
        const currentEntry = outfitRef.current[meta.key]
        if (!currentEntry || currentEntry.product.id !== freshProduct.id) continue
        const stillExists =
          currentEntry.variantId !== null &&
          freshProduct.variants.some((variant) => variant.id === currentEntry.variantId)
        const updatedOutfit: OutfitSlots = {
          ...outfitRef.current,
          [meta.key]: {
            ...currentEntry,
            product: freshProduct,
            variantId: stillExists ? currentEntry.variantId : null,
          },
        }
        outfitRef.current = updatedOutfit
        setOutfit(updatedOutfit)
      } catch {
        // Giữ nguyên dữ liệu hiện có trên bàn phối nếu tải lại chi tiết thất bại.
      }
    }
  }

  async function handleAddOutfitToCart() {
    if (addingBatchRef.current || cart.busy) return
    const batchItems = buildOutfitBatchItems(outfitRef.current)
    if (!batchItems.length) return

    addingBatchRef.current = true
    setAddingBatch(true)
    setBatchFeedback(null)

    try {
      const result = await cart.addMany(batchItems)
      if (!aliveRef.current) return
      if (
        result.status === 'partial_error' &&
        result.failed &&
        [400, 404, 409].includes(result.failed.status ?? 0)
      ) {
        await refreshFailedSlotProduct(result.failed.variantId)
      }
      if (!aliveRef.current) return
      setBatchFeedback({ kind: 'result', result })
    } catch (failure: unknown) {
      if (!aliveRef.current || isCancel(failure)) return
      setBatchFeedback({ kind: 'pre_send_error', message: toApiError(failure).message })
    } finally {
      addingBatchRef.current = false
      if (aliveRef.current) setAddingBatch(false)
    }
  }

  function handleRetrySlot(slot: StudioSlotKey) {
    const meta = STUDIO_SLOTS.find((item) => item.key === slot)
    if (!meta) return
    groupsBySlug[meta.rootSlug as StudioRootSlug].retry()
  }

  const summary = useMemo(() => computeOutfitSummary(outfit), [outfit])
  const batchItemsPreview = useMemo(() => buildOutfitBatchItems(outfit), [outfit])

  const limitExceededWarning = useMemo(() => {
    if (cart.state.status !== 'success' || !batchItemsPreview.length) return null
    const counts = new Map<number, { qty: number; label: string }>()
    for (const item of batchItemsPreview) {
      const qty = item.quantity ?? 1
      const current = counts.get(item.variantId)
      if (current) current.qty += qty
      else counts.set(item.variantId, { qty, label: item.label ?? `SKU #${item.variantId}` })
    }
    for (const [variantId, info] of counts) {
      const inCart = cart.state.cart.items.find((line) => line.variantId === variantId)?.quantity ?? 0
      if (inCart + info.qty > 20) {
        return `Sản phẩm ${info.label} đã có ${inCart} đơn vị trong giỏ (tối đa 20 đơn vị/SKU).`
      }
    }
    return null
  }, [cart.state, batchItemsPreview])

  const controlsBusy = addingBatch || cart.busy

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-stone-200 pb-6">
        <div className="min-w-0 space-y-2">
          <h1 className="break-words font-brand text-4xl">Phòng Phối Đồ Ảo — Mix &amp; Match Studio</h1>
          <p className="max-w-3xl break-words text-stone-700">
            Kết hợp trang phục, trang sức và phụ kiện đang bán tại Aura &amp; Gem, đối chiếu phiên bản (SKU), chia sẻ liên kết bản phối và thêm nhanh vào giỏ hàng.
          </p>
        </div>

        {categoriesReady && (
          <div className="flex flex-wrap gap-3">
            <Button
              variant="secondary"
              disabled={controlsBusy || (!anyCatalogInStock && anyWardrobeLoading)}
              onClick={handleSuggestOutfit}
            >
              Gợi ý một bộ phối
            </Button>
            <Button
              variant="secondary"
              disabled={summary.totalItems === 0}
              onClick={() => {
                void handleCopyShareLink()
              }}
            >
              Sao chép link bản phối
            </Button>
          </div>
        )}
      </header>

      {categoriesLoading && <LoadingState message="Đang tải danh mục sản phẩm cho Studio…" />}

      {!categoriesLoading && categoriesError && (
        <ErrorState
          message={`Chưa tải được cây danh mục: ${categoriesError}`}
          onRetry={retryCategories}
        />
      )}

      {categoriesReady && (
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-6">
            <WardrobeSelector
              activeSlot={activeSlot}
              onChangeSlot={setActiveSlot}
              slotStates={slotStates}
              outfit={outfit}
              onSelectProduct={handleSelectProduct}
              onRetrySlot={handleRetrySlot}
              formatCurrency={formatCurrency}
            />
          </div>

          <section aria-label="Bàn phối đồ" className="min-w-0 space-y-5 lg:col-span-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-2xl font-medium">Bàn phối</h2>
              <p className="text-sm text-stone-600">Đã chọn {summary.totalItems} / 4 khay</p>
            </div>

            {hydrating && <LoadingState message="Đang khôi phục bản phối từ liên kết…" />}

            {boardError && (
              <p role="alert" className="border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
                {boardError}
              </p>
            )}

            {boardNotice && (
              <p role="status" className="border border-stone-300 bg-stone-50 px-4 py-3 text-sm text-stone-800">
                {boardNotice}
              </p>
            )}

            {shareStatus && (
              <div role="status" className="space-y-3 border border-stone-300 bg-white p-4 text-sm text-stone-800">
                <p>{shareStatus}</p>
                {manualShareUrl && (
                  <Input
                    label="Đường dẫn bản phối (sao chép thủ công)"
                    readOnly
                    value={manualShareUrl}
                    onFocus={(event) => event.currentTarget.select()}
                  />
                )}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {STUDIO_SLOTS.map((meta) => (
                <OutfitSlot
                  key={meta.key}
                  meta={meta}
                  item={outfit[meta.key]}
                  slotError={slotErrors[meta.key]}
                  onChangeVariant={(variantId) => handleChangeVariant(meta.key, variantId)}
                  onRemove={() => handleRemoveSlot(meta.key)}
                  onFocusWardrobeSlot={() => setActiveSlot(meta.key)}
                  formatCurrency={formatCurrency}
                />
              ))}
            </div>

            <div className="space-y-4 border border-stone-300 bg-white p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <span className="text-base font-medium text-stone-900">
                  Tổng giá dự kiến ({summary.pricedItems} món đã chọn SKU)
                </span>
                <span className="text-2xl font-medium text-stone-950">
                  {formatCurrency(summary.estimatedTotal)}
                </span>
              </div>

              <p className="text-xs text-stone-600">
                Mỗi món tính số lượng 1. Giá, tồn kho và tổng tiền cuối cùng được quyết định từ phản hồi máy chủ khi thêm vào giỏ hàng.
              </p>

              {summary.totalItems === 0 && (
                <p role="status" className="text-sm text-stone-700">
                  Chưa có sản phẩm nào trên bàn phối. Hãy chọn từ tủ đồ hoặc bấm “Gợi ý một bộ phối”.
                </p>
              )}

              {summary.missingVariantSlots.length > 0 && (
                <p role="alert" className="text-sm text-amber-900">
                  Cần chọn phiên bản (SKU) cụ thể tại khay:{' '}
                  {summary.missingVariantSlots.map((slot) => slot.label).join(', ')}.
                </p>
              )}

              {summary.outOfStockSlots.length > 0 && (
                <p role="alert" className="text-sm text-red-800">
                  Có phiên bản hết hàng tại khay:{' '}
                  {summary.outOfStockSlots.map((slot) => slot.label).join(', ')}. Hãy đổi sang SKU còn hàng hoặc bỏ món.
                </p>
              )}

              {limitExceededWarning && (
                <p role="alert" className="text-sm text-red-800">
                  {limitExceededWarning}
                </p>
              )}

              <div className="border-t border-stone-200 pt-4">
                {auth.status === 'guest' && (
                  <Button className="w-full sm:w-auto" disabled={hydrating} onClick={handleLoginForCart}>
                    Đăng nhập để thêm bộ phối vào giỏ
                  </Button>
                )}

                {auth.status === 'checking' && (
                  <p role="status" className="text-sm text-stone-600">
                    Đang kiểm tra phiên đăng nhập…
                  </p>
                )}

                {auth.status === 'error' && (
                  <div className="space-y-3">
                    <p role="alert" className="text-sm text-red-800">
                      Chưa xác minh được phiên đăng nhập ({auth.message}). Vui lòng thử lại trước khi thêm vào giỏ.
                    </p>
                    <Button variant="secondary" onClick={() => void retrySession()}>
                      Thử lại phiên đăng nhập
                    </Button>
                  </div>
                )}

                {auth.status === 'authenticated' && auth.user.role !== 'CUSTOMER' && (
                  <p role="status" className="text-sm text-stone-700">
                    Giỏ hàng dành cho tài khoản khách hàng. Bạn vẫn có thể xem, phối thử và sao chép liên kết bản phối.
                  </p>
                )}

                {auth.status === 'authenticated' && auth.user.role === 'CUSTOMER' && (
                  <div className="space-y-3">
                    {cart.state.status === 'loading' && (
                      <p role="status" className="text-xs text-stone-600">
                        Đang đồng bộ giỏ hàng hiện tại…
                      </p>
                    )}

                    {cart.state.status === 'error' && (
                      <div role="alert" className="space-y-2 border border-red-200 bg-red-50 p-3 text-sm text-red-900">
                        <p>{cart.state.message}</p>
                        <Button variant="secondary" disabled={controlsBusy} onClick={() => void cart.refresh()}>
                          Tải lại giỏ hàng
                        </Button>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-3">
                      <Button
                        loading={addingBatch}
                        loadingText="Đang thêm bộ phối vào giỏ…"
                        disabled={
                          controlsBusy ||
                          cart.state.status !== 'success' ||
                          !summary.canPurchaseOutfit ||
                          Boolean(limitExceededWarning)
                        }
                        onClick={() => {
                          void handleAddOutfitToCart()
                        }}
                      >
                        Thêm bộ phối vào giỏ
                        {summary.totalItems > 0 ? ` (${summary.totalItems} món)` : ''}
                      </Button>
                      <Link to="/cart" className="text-sm underline hover:text-stone-600">
                        Mở giỏ hàng
                      </Link>
                    </div>
                  </div>
                )}
              </div>

              {batchFeedback && <BatchFeedbackAlert feedback={batchFeedback} />}
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
