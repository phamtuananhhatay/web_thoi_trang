import { useState } from 'react'
import type { FormEvent } from 'react'
import type { PublicVariant } from '../../types/catalog'
import {
  REFERENCE_DISCLAIMER,
  SIZE_ADVISOR_CONFIG,
  adviseNecklaceSize,
  advisePantsSize,
  adviseRingSize,
  adviseTopSize,
  adviseUnsupportedCategory,
  clearFitProfile,
  formatDecimalMm,
  getNecklaceOptions,
  saveFitProfile,
} from '../../utils/size-advisor'
import type {
  FitPreference,
  FitProfile,
  RingInputMode,
  SizeAdviceResult,
  SizeAdvisorKind,
} from '../../utils/size-advisor'
import { Button } from '../ui/Button'
import { Input } from '../ui/Input'
import { Modal } from '../ui/Modal'

export interface SizeAdvisorModalProps {
  open: boolean
  onClose: () => void
  productName: string
  categoryName?: string
  catalogError?: string
  onRetryCatalog?: () => void
  kind: SizeAdvisorKind
  variants: readonly PublicVariant[]
  profile: FitProfile | null
  onProfileChange: (next: FitProfile | null) => void
  onApplySize: (rawSize: string) => void
}

function formatSavedProfileSummary(profile: FitProfile): string {
  const parts: string[] = []
  if (profile.heightCm !== undefined && profile.weightKg !== undefined) {
    const pref = profile.fitPreference === 'relaxed' ? 'rộng thoải mái' : 'vừa vặn'
    parts.push(`Áo: ${profile.heightCm} cm · ${profile.weightKg} kg (${pref})`)
  }
  if (profile.waistCm !== undefined) parts.push(`Vòng eo tự nhiên: ${profile.waistCm} cm`)
  return parts.join(' · ') || 'Thông tin đã lưu từ tính năng trước được giữ trên thiết bị. Tư vấn hiện chỉ hỗ trợ số đo áo và quần.'
}

function RingGuideGraphic() {
  return (
    <div className="border border-stone-200 bg-stone-50 p-3 text-sm text-stone-700">
      <div className="flex items-center gap-4">
        <svg
          width="76"
          height="56"
          viewBox="0 0 76 56"
          fill="none"
          aria-hidden="true"
          className="shrink-0 text-stone-800"
        >
          <circle cx="28" cy="28" r="18" stroke="currentColor" strokeWidth="2" />
          <line x1="11" y1="28" x2="45" y2="28" stroke="currentColor" strokeDasharray="3 2" strokeWidth="1.5" />
          <text x="24" y="24" fontSize="10" fill="currentColor">d</text>
          <path d="M56 12 C68 18, 68 38, 56 44" stroke="currentColor" strokeWidth="1.5" fill="none" />
          <text x="63" y="31" fontSize="10" fill="currentColor">C</text>
        </svg>
        <p className="min-w-0">
          Đo đường kính lòng trong nhẫn có sẵn (<strong>d</strong>, mm) hoặc quấn giấy quanh ngón tay để đo chu vi (<strong>C</strong>, mm). Hình chỉ minh họa cách đo, không phải thước vật lý trên màn hình.
        </p>
      </div>
    </div>
  )
}

function AdvisorForm({
  categoryName,
  catalogError,
  onRetryCatalog,
  kind,
  variants,
  profile,
  onProfileChange,
  onApplySize,
  onClose,
}: Omit<SizeAdvisorModalProps, 'open' | 'productName'>) {
  const supportsMeasurements = ['top', 'pants'].includes(kind)
  const necklaceOptions = kind === 'necklace' ? getNecklaceOptions(variants) : []
  const initialNecklace =
    profile?.necklaceLengthCm !== undefined
      ? necklaceOptions.find(
          (opt) => opt.lengthCm !== null && Math.abs(opt.lengthCm - profile.necklaceLengthCm!) < 1e-6,
        )?.label ?? ''
      : necklaceOptions[0]?.label ?? ''

  const [heightCm, setHeightCm] = useState(profile?.heightCm !== undefined ? String(profile.heightCm) : '')
  const [weightKg, setWeightKg] = useState(profile?.weightKg !== undefined ? String(profile.weightKg) : '')
  const [fitPreference, setFitPreference] = useState<FitPreference>(profile?.fitPreference ?? 'regular')
  const [waistCm, setWaistCm] = useState(profile?.waistCm !== undefined ? String(profile.waistCm) : '')
  const [ringMode, setRingMode] = useState<RingInputMode>('diameter')
  const [ringValueMm, setRingValueMm] = useState(
    profile?.ringDiameterMm !== undefined ? String(Number(profile.ringDiameterMm.toFixed(2))) : '',
  )
  const [necklaceSize, setNecklaceSize] = useState(initialNecklace)
  const [saveOnDevice, setSaveOnDevice] = useState(false)
  const [computedResult, setResult] = useState<SizeAdviceResult | null>(null)
  const result = supportsMeasurements
    ? computedResult?.kind === kind ? computedResult : null
    : adviseUnsupportedCategory(variants, categoryName)
  const [storageFeedback, setStorageFeedback] = useState<{ ok: boolean; text: string } | null>(null)

  function computeCurrentAdvice(): SizeAdviceResult {
    if (kind === 'top') return adviseTopSize({ heightCm, weightKg, fitPreference }, variants)
    if (kind === 'pants') return advisePantsSize({ waistCm }, variants)
    if (kind === 'ring') return adviseRingSize({ mode: ringMode, valueMm: ringValueMm }, variants)
    if (kind === 'necklace') return adviseNecklaceSize({ selectedSize: necklaceSize }, variants)
    return adviseUnsupportedCategory(variants, categoryName)
  }

  function persistPatch(patch: Partial<Omit<FitProfile, 'version'>>) {
    const saved = saveFitProfile(patch)
    if (saved.ok && saved.profile) {
      onProfileChange(saved.profile)
      setStorageFeedback({ ok: true, text: 'Đã lưu số đo trên trình duyệt của thiết bị này.' })
    } else {
      setStorageFeedback({
        ok: false,
        text: saved.error ?? 'Không lưu được thông tin trên thiết bị này.',
      })
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setStorageFeedback(null)
    const nextResult = computeCurrentAdvice()
    setResult(nextResult)
  }

  function handleSaveExplicit() {
    if (!saveOnDevice) {
      setStorageFeedback({ ok: false, text: 'Hãy đánh dấu “Lưu thông tin trên thiết bị này” trước khi xác nhận lưu.' })
      return
    }
    const nextResult = computeCurrentAdvice()
    setResult(nextResult)
    if (nextResult.status === 'invalid_input' || !nextResult.profilePatch) {
      setStorageFeedback({ ok: false, text: 'Cần nhập số đo hợp lệ trước khi lưu trên thiết bị.' })
      return
    }
    persistPatch(nextResult.profilePatch)
  }

  function handleClearProfile() {
    const cleared = clearFitProfile()
    onProfileChange(null)
    setSaveOnDevice(false)
    setStorageFeedback({
      ok: cleared,
      text: cleared
        ? 'Đã xóa thông tin số đo đã lưu trên thiết bị này.'
        : 'Không truy cập được bộ nhớ trình duyệt để xóa, dữ liệu phiên hiện tại đã được đặt lại.',
    })
  }

  const fieldErrors = result?.status === 'invalid_input' ? result.fieldErrors : undefined
  const selectedNecklaceOption = necklaceOptions.find((opt) => opt.label === necklaceSize)

  return (
    <div className="space-y-5">
      {catalogError && !supportsMeasurements && (
        <div role="status" className="border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
          <p>Chưa tải được danh mục sản phẩm nên tạm chuyển sang chế độ chọn size thủ công.</p>
          {onRetryCatalog && (
            <Button variant="secondary" className="mt-2" onClick={onRetryCatalog}>
              Thử tải lại danh mục
            </Button>
          )}
        </div>
      )}

      {profile && (
        <div className="border border-stone-300 bg-stone-50 p-3 text-sm">
          <p className="font-medium text-stone-900">Thông tin đã lưu trên thiết bị này</p>
          <p className="mt-1 break-words text-stone-700">{formatSavedProfileSummary(profile)}</p>
          <div className="mt-3">
            <Button variant="secondary" onClick={handleClearProfile}>
              Xóa thông tin đã lưu
            </Button>
          </div>
        </div>
      )}

      {supportsMeasurements ? (
        <form noValidate onSubmit={handleSubmit} className="space-y-4">
          <p className="text-sm text-stone-600">Có thể nhập số thập phân bằng dấu phẩy hoặc dấu chấm, ví dụ 73,5 hoặc 73.5.</p>
          {kind === 'top' && (
            <>
              <p className="text-sm text-stone-700">
                Nhập chiều cao ({SIZE_ADVISOR_CONFIG.ranges.heightCm.min}–{SIZE_ADVISOR_CONFIG.ranges.heightCm.max} cm) và cân nặng ({SIZE_ADVISOR_CONFIG.ranges.weightKg.min}–{SIZE_ADVISOR_CONFIG.ranges.weightKg.max} kg) để tra bảng size áo tham khảo.
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Chiều cao (cm)"
                  type="text"
                  inputMode="decimal"
                  hint="Đứng thẳng, không mang giày; đo từ sàn đến đỉnh đầu bằng cm."
                  placeholder="Ví dụ: 168"
                  value={heightCm}
                  onChange={(event) => {
                    setHeightCm(event.target.value)
                    setResult(null)
                  }}
                  error={fieldErrors?.heightCm}
                />
                <Input
                  label="Cân nặng (kg)"
                  type="text"
                  inputMode="decimal"
                  hint="Cân khi mặc đồ nhẹ và ghi lại cân nặng bằng kg."
                  placeholder="Ví dụ: 60"
                  value={weightKg}
                  onChange={(event) => {
                    setWeightKg(event.target.value)
                    setResult(null)
                  }}
                  error={fieldErrors?.weightKg}
                />
              </div>
              <div>
                <label htmlFor="advisor-fit-preference" className="mb-2 block font-medium">
                  Sở thích mặc
                </label>
                <select
                  id="advisor-fit-preference"
                  className="input max-w-full overflow-hidden text-ellipsis"
                  aria-invalid={fieldErrors?.fitPreference ? true : undefined}
                  aria-describedby={fieldErrors?.fitPreference ? 'advisor-fit-preference-error' : undefined}
                  value={fitPreference}
                  onChange={(event) => {
                    setFitPreference(event.target.value as FitPreference)
                    setResult(null)
                  }}
                >
                  <option value="regular">Vừa vặn (mặc định)</option>
                  <option value="relaxed">Rộng thoải mái (+1 bậc khi bảng hỗ trợ)</option>
                </select>
                {fieldErrors?.fitPreference && (
                  <p id="advisor-fit-preference-error" className="mt-2 text-sm text-red-800">{fieldErrors.fitPreference}</p>
                )}
              </div>
            </>
          )}

          {kind === 'pants' && (
            <>
              <p className="text-sm text-stone-700">
                Nhập số đo vòng eo tự nhiên ({SIZE_ADVISOR_CONFIG.ranges.waistCm.min}–{SIZE_ADVISOR_CONFIG.ranges.waistCm.max} cm) để quy đổi sang nhãn size quần số tham khảo (28–32).
              </p>
              <Input
                label="Vòng eo tự nhiên (cm)"
                type="text"
                inputMode="decimal"
                hint="Quấn thước dây ngang phần eo tự nhiên (chỗ nhỏ nhất của eo), giữ thước vừa sát và thở bình thường. Đo bằng cm, không dùng số đo cạp quần."
                placeholder="Ví dụ: 76"
                value={waistCm}
                onChange={(event) => {
                  setWaistCm(event.target.value)
                  setResult(null)
                }}
                error={fieldErrors?.waistCm}
              />
            </>
          )}

          {kind === 'ring' && (
            <>
              <RingGuideGraphic />
              <div>
                <label htmlFor="advisor-ring-mode" className="mb-2 block font-medium">
                  Cách đo nhẫn
                </label>
                <select
                  id="advisor-ring-mode"
                  className="input max-w-full overflow-hidden text-ellipsis"
                  value={ringMode}
                  onChange={(event) => {
                    const nextMode = event.target.value as RingInputMode
                    setRingMode(nextMode)
                    setRingValueMm('')
                    setResult(null)
                  }}
                >
                  <option value="diameter">
                    Đường kính lòng trong nhẫn có sẵn ({SIZE_ADVISOR_CONFIG.ranges.ringDiameterMm.min}–{SIZE_ADVISOR_CONFIG.ranges.ringDiameterMm.max} mm)
                  </option>
                  <option value="circumference">
                    Chu vi ngón tay ({SIZE_ADVISOR_CONFIG.ranges.ringCircumferenceMm.min}–{SIZE_ADVISOR_CONFIG.ranges.ringCircumferenceMm.max} mm)
                  </option>
                </select>
              </div>
              <Input
                label={ringMode === 'diameter' ? 'Đường kính lòng nhẫn (mm)' : 'Chu vi ngón tay (mm)'}
                type="number"
                inputMode="decimal"
                step="0.1"
                placeholder={ringMode === 'diameter' ? 'Ví dụ: 16.8' : 'Ví dụ: 53'}
                value={ringValueMm}
                onChange={(event) => {
                  setRingValueMm(event.target.value)
                  setResult(null)
                }}
                error={fieldErrors?.ringValueMm}
              />
            </>
          )}

          {kind === 'necklace' && (
            <>
              <p className="text-sm text-stone-700">
                Chọn chiều dài dây chuyền đang có của mẫu này. Mô tả vị trí rơi chỉ mang tính minh họa tham khảo.
              </p>
              {necklaceOptions.length > 0 ? (
                <div>
                  <label htmlFor="advisor-necklace-length" className="mb-2 block font-medium">
                    Chiều dài dây chuyền
                  </label>
                  <select
                    id="advisor-necklace-length"
                    className="input max-w-full overflow-hidden text-ellipsis"
                    value={necklaceSize}
                    onChange={(event) => {
                      setNecklaceSize(event.target.value)
                      setResult(null)
                    }}
                  >
                    <option value="">Chọn chiều dài</option>
                    {necklaceOptions.map((opt) => (
                      <option key={opt.label} value={opt.label}>
                        {opt.label}
                        {opt.inStock ? '' : ' · Hết hàng'}
                      </option>
                    ))}
                  </select>
                  {selectedNecklaceOption?.placementHint && (
                    <p className="mt-2 text-sm text-stone-600">{selectedNecklaceOption.placementHint}</p>
                  )}
                  {fieldErrors?.necklaceSize && (
                    <p className="mt-2 text-sm text-red-800">{fieldErrors.necklaceSize}</p>
                  )}
                </div>
              ) : (
                <p className="text-sm text-stone-700">Sản phẩm hiện chưa có thông tin chiều dài để lựa chọn.</p>
              )}
            </>
          )}

          <div className="border border-stone-200 p-3 text-sm">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                className="mt-1 h-4 w-4 shrink-0"
                checked={saveOnDevice}
                onChange={(event) => {
                  setSaveOnDevice(event.target.checked)
                  setStorageFeedback(null)
                }}
              />
              <span>
                <span className="font-medium text-stone-900">Lưu thông tin trên thiết bị này</span>
                <span className="mt-1 block text-stone-600">
                  Dữ liệu chỉ lưu cục bộ trên trình duyệt của thiết bị này (có thể dùng chung nếu nhiều người cùng dùng trình duyệt), không gắn với tài khoản đăng nhập.
                </span>
                <span className="mt-1 block text-stone-600">
                  Đánh dấu rồi chọn “Xác nhận lưu thông tin” để lưu hoặc cập nhật số đo. Xem gợi ý và áp dụng size không lưu số đo.
                </span>
              </span>
            </label>
          </div>

          <div className="flex flex-wrap gap-3">
            <Button type="submit">Xem gợi ý tham khảo</Button>
            {saveOnDevice && (
              <Button variant="secondary" onClick={handleSaveExplicit}>
                Xác nhận lưu thông tin
              </Button>
            )}
          </div>
        </form>
      ) : null}

      {storageFeedback && (
        <p
          role={storageFeedback.ok ? 'status' : 'alert'}
          className={`text-sm ${storageFeedback.ok ? 'text-green-800' : 'text-red-800'}`}
        >
          {storageFeedback.text}
        </p>
      )}

      {result && result.status !== 'invalid_input' && (
        <div
          role={result.status === 'out_of_stock' ? 'alert' : 'status'}
          className="space-y-3 border border-stone-300 bg-stone-50 p-4 text-sm"
        >
          {result.recommendedSize && (
            <p className="text-base font-medium text-stone-950">
              Size tham khảo: {result.recommendedSize}
            </p>
          )}

          {result.ringMeasurement && (
            <p className="text-base font-medium text-stone-950">
              Đường kính lòng trong: {formatDecimalMm(result.ringMeasurement.diameterMm)} mm · Chu vi tương đương:{' '}
              {formatDecimalMm(result.ringMeasurement.circumferenceMm)} mm
            </p>
          )}

          <p className="text-stone-800">{result.message}</p>

          {result.kind === 'top' && result.profilePatch?.heightCm !== undefined && result.profilePatch.weightKg !== undefined && (
            <p className="text-stone-700">
              Dựa trên chiều cao {result.profilePatch.heightCm} cm và cân nặng {result.profilePatch.weightKg} kg; lấy bậc lớn hơn từ hai số đo trong bảng áo tham khảo.
            </p>
          )}
          {result.kind === 'pants' && result.profilePatch?.waistCm !== undefined && (
            <p className="text-stone-700">
              Dựa trên vòng eo tự nhiên {result.profilePatch.waistCm} cm, đối chiếu bảng size quần số 28–32 tham khảo.
            </p>
          )}
          {result.status === 'matched' && (
            <p className="text-stone-700">Size này có phiên bản còn hàng. Hãy hoàn tất chọn màu, chất liệu hoặc SKU trước khi thêm vào giỏ.</p>
          )}

          {result.relaxedNote && <p className="text-stone-700">{result.relaxedNote}</p>}

          {result.availableSizes.length > 0 && result.status !== 'matched' && (
            <div>
              <p className="font-medium text-stone-900">Các size hiện có của sản phẩm:</p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {result.availableSizes.map((opt) => (
                  <li
                    key={opt.label}
                    className="border border-stone-300 bg-white px-2.5 py-1 text-xs text-stone-800"
                  >
                    {opt.label} · {opt.inStock ? 'Còn hàng' : 'Hết hàng'}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <p className="border-t border-stone-200 pt-2 text-xs text-stone-600">
            {result.disclaimer || REFERENCE_DISCLAIMER}
          </p>

          {result.status === 'matched' && result.matchedVariantSize !== null && (
            <div className="pt-1">
              <Button
                onClick={() => {
                  const latestResult = computeCurrentAdvice()
                  setResult(latestResult)
                  if (latestResult.status !== 'matched' || latestResult.matchedVariantSize === null) return
                  onApplySize(latestResult.matchedVariantSize)
                  onClose()
                }}
              >
                Áp dụng size {result.recommendedSize}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export function SizeAdvisorModal({
  open,
  onClose,
  productName,
  ...formProps
}: SizeAdvisorModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Tư vấn chọn size tham khảo"
      description={`Sản phẩm: ${productName}`}
    >
      {open && <AdvisorForm {...formProps} onClose={onClose} />}
    </Modal>
  )
}
