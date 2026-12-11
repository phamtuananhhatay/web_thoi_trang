import { useEffect, useRef, useState } from 'react'
import { isCancel } from 'axios'
import { createTryOn } from '../../api/tryon'
import { toApiError } from '../../utils/api-error'
import { prepareTryOnImage } from '../../utils/tryon-image'
import { Button } from '../ui/Button'
import { Modal } from '../ui/Modal'

interface Props {
  productId: number
  variantId: number
  productName: string
  color: string
  garmentUrl: string
  onClose: () => void
}

export function TryOnModal({ productId, variantId, productName, color, garmentUrl, onClose }: Props) {
  const [file, setFile] = useState<File>()
  const [preview, setPreview] = useState('')
  const [result, setResult] = useState('')
  const [preparing, setPreparing] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [uncertain, setUncertain] = useState(false)
  const [acknowledged, setAcknowledged] = useState(false)
  const [garmentReady, setGarmentReady] = useState(false)
  const [garmentError, setGarmentError] = useState(false)
  const alive = useRef(false)
  const sending = useRef(false)
  const resources = useRef<{ active: AbortController | null; previewUrl: string; sequence: number }>({ active: null, previewUrl: '', sequence: 0 })
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const owned = resources.current
    alive.current = true
    return () => {
      alive.current = false
      owned.sequence++
      owned.active?.abort()
      URL.revokeObjectURL(owned.previewUrl)
    }
  }, [])

  async function choose(files: FileList | null) {
    if (sending.current || !files?.length) return
    const task = ++resources.current.sequence
    URL.revokeObjectURL(resources.current.previewUrl)
    resources.current.previewUrl = ''
    setFile(undefined); setPreview(''); setResult(''); setError('')
    if (files.length !== 1) { setError('Vui lòng chọn một ảnh người mỗi lần.'); setPreparing(false); return }
    setPreparing(true)
    try {
      const normalized = await prepareTryOnImage(files[0])
      if (!alive.current || resources.current.sequence !== task) return
      const url = URL.createObjectURL(normalized)
      resources.current.previewUrl = url
      setFile(normalized); setPreview(url)
    } catch (failure) {
      if (alive.current && resources.current.sequence === task) setError(failure instanceof Error ? failure.message : 'Không xử lý được ảnh.')
    } finally {
      if (alive.current && resources.current.sequence === task) setPreparing(false)
      if (input.current) input.current.value = ''
    }
  }

  async function generate() {
    if (sending.current || preparing || !file || !garmentReady || uncertain && !acknowledged) return
    sending.current = true
    const controller = new AbortController()
    resources.current.active = controller
    const task = ++resources.current.sequence
    setPending(true); setError(''); setResult(''); setAcknowledged(false)
    let dispatched = false
    try {
      const requestId = crypto.randomUUID()
      dispatched = true
      const response = await createTryOn(file, productId, variantId, requestId, controller.signal)
      if (!alive.current || resources.current.sequence !== task || controller.signal.aborted) return
      setResult(response.image); setUncertain(false)
    } catch (failure) {
      if (!alive.current || resources.current.sequence !== task || controller.signal.aborted || isCancel(failure)) return
      const problem = toApiError(failure)
      const unknown = dispatched && (!problem.status || [409, 500, 502, 504].includes(problem.status))
      setUncertain(unknown)
      setError(unknown
        ? 'Chưa xác nhận được kết quả; yêu cầu có thể đã phát sinh phí. Không tự gửi lại. Hãy kiểm tra yêu cầu trước khi tạo lượt mới.'
        : dispatched ? problem.message : 'Trình duyệt chưa tạo được mã yêu cầu. Vui lòng cập nhật trình duyệt và thử lại.')
    } finally {
      if (resources.current.active === controller) resources.current.active = null
      sending.current = false
      if (alive.current && resources.current.sequence === task) setPending(false)
    }
  }

  return <Modal open title="Thử áo bằng AI" onClose={onClose}
    description={`${productName} · Màu ${color}. Ảnh mô phỏng ngoại hình, không xác định size hoặc độ vừa thực tế.`}>
    <div className="space-y-5">
      <div className="rounded border border-stone-200 bg-stone-50 p-3 text-sm text-stone-700">
        <p>Chọn ảnh của bạn hoặc người đã đồng ý: một người, thấy rõ thân trên, ánh sáng tốt, tay không che áo.</p>
        <p className="mt-2">Ảnh người và ảnh áo sẽ được gửi đến OpenAI để xử lý. Ứng dụng không lưu ảnh vào lịch sử; dữ liệu tại nhà cung cấp tuân theo chính sách của họ.</p>
        <p className="mt-2">Mỗi lần bấm tạo ảnh có thể phát sinh phí. Đóng hộp thoại hoặc đổi biến thể không bảo đảm hủy xử lý AI. Hãy kiểm tra lượt trước nếu chưa nhận được kết quả.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <figure className="min-w-0 rounded border border-stone-200 p-3">
          <figcaption className="mb-2 font-medium">Áo sẽ thử · {color}</figcaption>
          <img src={garmentUrl} alt={`Áo ${productName}, màu ${color}`} className="h-52 w-full object-contain"
            onLoad={() => { setGarmentReady(true); setGarmentError(false) }}
            onError={() => { setGarmentReady(false); setGarmentError(true) }} />
          {garmentError && <p role="alert" className="mt-2 text-sm text-red-800">Không tải được ảnh áo. Vui lòng đóng và tải lại sản phẩm trước khi thử.</p>}
        </figure>
        <div className="min-w-0 rounded border-2 border-dashed border-stone-300 p-3"
          onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); void choose(event.dataTransfer.files) }}>
          <label className="block font-medium" htmlFor="tryon-person">Ảnh của bạn</label>
          <p id="tryon-upload-help" className="my-2 text-sm text-stone-600">Chọn hoặc kéo thả một ảnh JPEG, PNG, WebP tĩnh, tối đa 5 MiB.</p>
          <input ref={input} id="tryon-person" type="file" accept="image/jpeg,image/png,image/webp" disabled={pending}
            aria-describedby="tryon-upload-help" className="block w-full min-w-0 text-sm file:mr-2 file:rounded file:border file:border-stone-300 file:bg-white file:px-3 file:py-2"
            onChange={event => { void choose(event.target.files) }} />
          {preview && <img src={preview} alt="Ảnh trước khi thử áo" className="mt-3 h-52 w-full object-contain" />}
          {preparing && <p role="status" className="mt-2 text-sm">Đang chuẩn bị ảnh…</p>}
        </div>
      </div>
      {error && <p role="alert" className="break-words text-sm text-red-800">{error}</p>}
      {uncertain && !pending && <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" checked={acknowledged} onChange={event => setAcknowledged(event.target.checked)} className="mt-1" />
        <span>Tôi đã kiểm tra yêu cầu trước và muốn tạo một lượt mới có thể phát sinh phí.</span>
      </label>}
      {pending && <p role="status" className="text-sm">Đang tạo ảnh thử áo… Vui lòng chờ, không gửi lại yêu cầu.</p>}
      {result && <figure className="rounded border border-stone-200 p-3">
        <figcaption className="mb-2 font-medium">Sau khi thử · Kết quả AI tham khảo</figcaption>
        <img src={result} alt="Ảnh sau khi thử áo bằng AI" className="max-h-[32rem] w-full object-contain" />
        <a href={result} download={`thu-ao-${productId}-${variantId}.png`} className="button button-secondary mt-3">Tải ảnh PNG</a>
      </figure>}
      <div className="flex flex-wrap gap-3">
        <Button loading={pending} loadingText="Đang tạo ảnh…" disabled={preparing || !file || !garmentReady || uncertain && !acknowledged}
          onClick={() => { void generate() }}>{result ? 'Tạo lượt mới' : 'Tạo ảnh thử áo'}</Button>
        <Button variant="secondary" onClick={onClose}>{result ? 'Tiếp tục chọn size / mua hàng' : 'Đóng'}</Button>
      </div>
    </div>
  </Modal>
}
