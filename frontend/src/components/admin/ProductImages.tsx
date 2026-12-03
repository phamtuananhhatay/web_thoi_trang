import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { getAdminProductImages, uploadAdminProductImage, deleteAdminProductImage } from '../../api/admin-catalog'
import type { AdminProductImage } from '../../types/admin-catalog'
import { getImageUrl } from '../../utils/image-url'
import { toApiError } from '../../utils/api-error'
import { Button } from '../ui/Button'
import { Input } from '../ui/Input'
import { Modal } from '../ui/Modal'
import { LoadingState, ErrorState, EmptyState } from '../ui/DataState'

export function ProductImages({ productId }: { productId: number }) {
  const [images, setImages] = useState<AdminProductImage[] | null>(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [retry, setRetry] = useState(0)
  const [deleting, setDeleting] = useState<AdminProductImage | null>(null)
  const locked = useRef(false)
  const active = useRef(true)
  const fileInput = useRef<HTMLInputElement>(null)
  useEffect(() => { active.current = true; return () => { active.current = false } }, [])
  useEffect(() => {
    const controller = new AbortController()
    getAdminProductImages(productId, controller.signal).then((data) => { if (!controller.signal.aborted) setImages(data) }).catch((e) => { if (!controller.signal.aborted) setError(toApiError(e).message) })
    return () => controller.abort()
  }, [productId, retry])
  async function mutate(action: () => Promise<unknown>) {
    if (locked.current) return
    locked.current = true; setBusy(true); setError(''); setMessage('')
    try {
      await action()
      if (!active.current) return
      setDeleting(null)
      if (fileInput.current) fileInput.current.value = ''
      setMessage('Đã lưu thay đổi ảnh.')
      try {
        const data = await getAdminProductImages(productId)
        if (active.current) setImages(data)
      } catch {
        if (active.current) { setImages(null); setError('Thao tác ảnh đã thành công nhưng chưa tải lại được danh sách. Chọn Thử lại để đọc lại ảnh.') }
      }
    } catch (e) {
      if (active.current) {
        setError(`${toApiError(e).message} Sản phẩm đã có vẫn được giữ. Nếu mất phản hồi, tải lại danh sách ảnh để xác minh trước khi gửi lại.`)
        setRetry((n) => n + 1)
      }
    } finally { locked.current = false; if (active.current) setBusy(false) }
  }
  function upload(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const file = fileInput.current?.files?.[0]
    if (!file || !file.size) { setError('Chọn ảnh để tải lên.'); return }
    if (file.size > 5 * 1024 * 1024) { setError('Ảnh tối đa 5 MB.'); return }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { setError('Chỉ chấp nhận ảnh JPEG, PNG hoặc WebP.'); return }
    void mutate(() => uploadAdminProductImage(productId, file, { color: String(form.get('color') ?? '').trim(), isThumbnail: form.get('isThumbnail') === 'on' }))
  }
  return <section className="space-y-4 border border-stone-300 bg-white p-5">
    <h2 className="text-2xl">Ảnh sản phẩm</h2>
    {error && <ErrorState message={error} onRetry={busy ? undefined : () => { setError(''); setRetry((n) => n + 1) }} />}
    {message && <p role="status">{message}</p>}
    <form onSubmit={upload}><fieldset disabled={busy} className="space-y-4">
      <Input ref={fileInput} label="Chọn ảnh (JPEG, PNG, WebP; tối đa 5 MB)" type="file" accept="image/jpeg,image/png,image/webp" required />
      <Input label="Màu ảnh (tùy chọn)" name="color" maxLength={50} />
      <label className="flex gap-2"><input type="checkbox" name="isThumbnail" />Dùng làm ảnh đại diện</label>
      <Button type="submit" loading={busy}>Tải ảnh lên</Button>
    </fieldset></form>
    {!images ? (!error && <LoadingState />) : images.length === 0 ? <EmptyState message="Sản phẩm chưa có ảnh." /> : <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{images.map((image) => <figure key={image.id} className="space-y-2 border border-stone-200 p-3">
      <img src={getImageUrl(image.imageUrl)} alt={image.color ? `Ảnh màu ${image.color}` : 'Ảnh sản phẩm'} className="h-48 w-full object-contain" />
      <figcaption>{image.color || 'Mọi màu'}{image.isThumbnail ? ' · Ảnh đại diện' : ''}</figcaption>
      <Button variant="secondary" disabled={busy} onClick={() => setDeleting(image)}>Xóa ảnh</Button>
    </figure>)}</div>}
    <Modal open={deleting !== null} title="Xác nhận xóa ảnh" onClose={() => setDeleting(null)} dismissible={!busy}>
      <p>Ảnh này sẽ được gỡ khỏi sản phẩm.</p>
      {error && <ErrorState message={error} />}
      <Button className="mt-4" loading={busy} onClick={() => { if (deleting) void mutate(() => deleteAdminProductImage(deleting.id)) }}>Xóa ảnh</Button>
    </Modal>
  </section>
}
