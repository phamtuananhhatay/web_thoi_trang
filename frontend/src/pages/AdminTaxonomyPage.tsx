import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { getAdminCategories, getAdminBrands, createAdminCategory, updateAdminCategory, createAdminBrand, updateAdminBrand } from '../api/admin-catalog'
import type { AdminCategory, AdminBrand, CategoryRequest } from '../types/admin-catalog'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { Modal } from '../components/ui/Modal'
import { LoadingState, EmptyState, ErrorState } from '../components/ui/DataState'
import { toApiError } from '../utils/api-error'
import type { FieldErrors } from '../types/api'

export function AdminTaxonomyPage({ kind }: { kind: 'categories' | 'brands' }) {
  const categoryMode = kind === 'categories'
  const title = categoryMode ? 'Danh mục' : 'Thương hiệu'
  const [items, setItems] = useState<(AdminCategory | AdminBrand)[] | null>(null)
  const [error, setError] = useState('')
  const [fields, setFields] = useState<FieldErrors>({})
  const [formError, setFormError] = useState('')
  const [message, setMessage] = useState('')
  const [retry, setRetry] = useState(0)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [statusItem, setStatusItem] = useState<AdminCategory | AdminBrand | null>(null)
  const [statusError, setStatusError] = useState('')
  const [form, setForm] = useState<CategoryRequest>({ name: '', slug: '', parentId: null, isActive: true })
  const locked = useRef(false)
  const active = useRef(true)
  useEffect(() => { active.current = true; return () => { active.current = false } }, [])
  useEffect(() => {
    const controller = new AbortController()
    const request = categoryMode ? getAdminCategories(controller.signal) : getAdminBrands(controller.signal)
    request.then((data) => { if (!controller.signal.aborted) { setItems(data); setError('') } }).catch((e) => { if (!controller.signal.aborted) setError(toApiError(e).message) })
    return () => controller.abort()
  }, [categoryMode, retry])
  const categories = categoryMode ? (items ?? []) as AdminCategory[] : []
  const hasChildren = editing !== null && categories.some((c) => c.parentId === editing)
  const parents = categories.filter((c) => c.parentId === null && c.id !== editing)
  function edit(item?: AdminCategory | AdminBrand) {
    setEditing(item?.id ?? null)
    setForm({ name: item?.name ?? '', slug: item && 'slug' in item ? item.slug : '', parentId: item && 'parentId' in item ? item.parentId : null, isActive: item?.isActive ?? true })
    setFormError(''); setFields({}); setOpen(true)
  }
  async function changeStatus() {
    if (!statusItem || locked.current) return
    locked.current = true; setBusy(true); setStatusError(''); setMessage('')
    try {
      if ('slug' in statusItem) {
        await updateAdminCategory(statusItem.id, { name: statusItem.name, slug: statusItem.slug, parentId: statusItem.parentId, isActive: !statusItem.isActive })
      } else {
        await updateAdminBrand(statusItem.id, { name: statusItem.name, isActive: !statusItem.isActive })
      }
      if (active.current) { setStatusItem(null); setMessage('Đã đổi trạng thái. Đang đọc lại danh sách.'); setRetry((n) => n + 1) }
    } catch (e) {
      if (active.current) { setStatusError(toApiError(e).message); setRetry((n) => n + 1) }
    } finally { locked.current = false; if (active.current) setBusy(false) }
  }
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (locked.current) return
    const validation: FieldErrors = {}
    if (!form.name.trim()) validation.name = 'Tên không được để trống.'
    if (categoryMode && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(form.slug)) validation.slug = 'Slug gồm chữ thường, số và dấu gạch ngang giữa các từ.'
    if (categoryMode && form.parentId !== null && (hasChildren || !parents.some((p) => p.id === form.parentId))) validation.parentId = 'Danh mục cha không hợp lệ; cây chỉ có hai cấp.'
    setFields(validation)
    if (Object.keys(validation).length) return
    locked.current = true; setBusy(true); setFormError(''); setMessage('')
    try {
      if (categoryMode) {
        const request = { ...form, name: form.name.trim() }
        if (editing !== null) await updateAdminCategory(editing, request)
        else await createAdminCategory(request)
      } else {
        const request = { name: form.name.trim(), isActive: form.isActive }
        if (editing !== null) await updateAdminBrand(editing, request)
        else await createAdminBrand(request)
      }
      if (!active.current) return
      setOpen(false); setMessage('Đã lưu. Đang đọc lại danh sách từ máy chủ.'); setRetry((n) => n + 1)
    } catch (e) {
      if (active.current) { const failure = toApiError(e); setFormError(failure.message); setFields(failure.fieldErrors) }
    } finally { locked.current = false; if (active.current) setBusy(false) }
  }
  return <section className="space-y-6">
    <div className="flex flex-wrap justify-between gap-4"><h1 className="text-3xl font-medium">{title}</h1><Button disabled={!items || busy} onClick={() => edit()}>Thêm {title.toLowerCase()}</Button></div>
    {message && <p role="status">{message}</p>}
    {error && <ErrorState message={error} onRetry={() => setRetry((n) => n + 1)} />}
    {!items ? (!error && <LoadingState />) : items.length === 0 ? <EmptyState /> : <div className="overflow-x-auto"><table className="w-full min-w-[650px] bg-white text-left"><thead><tr>{['Tên', ...(categoryMode ? ['Slug', 'Danh mục cha'] : []), 'Trạng thái', 'Thao tác'].map((s) => <th className="border-b p-3" key={s}>{s}</th>)}</tr></thead><tbody>{items.map((item) => <tr key={item.id}>
      <td className="border-b p-3">{item.name}</td>
      {categoryMode && 'slug' in item && <><td className="border-b p-3">{item.slug}</td><td className="border-b p-3">{item.parentId === null ? 'Cấp gốc' : categories.find((c) => c.id === item.parentId)?.name ?? `#${item.parentId}`}</td></>}
      <td className="border-b p-3">{item.isActive ? 'Đang hiện' : 'Đã ẩn'}</td><td className="border-b p-3"><div className="flex gap-2"><Button variant="secondary" disabled={busy} onClick={() => edit(item)}>Sửa</Button><Button variant="secondary" disabled={busy} onClick={() => { setStatusError(''); setStatusItem(item) }}>{item.isActive ? 'Ẩn' : 'Hiện'}</Button></div></td>
    </tr>)}</tbody></table></div>}
    <Modal open={open} title={`${editing === null ? 'Thêm' : 'Sửa'} ${title.toLowerCase()}`} onClose={() => setOpen(false)} dismissible={!busy}>
      <form onSubmit={submit}><fieldset disabled={busy} className="space-y-4">
        {formError && <ErrorState message={formError} />}
        <Input label="Tên" required maxLength={100} value={form.name} error={fields.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        {categoryMode && <>
          <Input label="Slug" required maxLength={120} pattern="[a-z0-9]+(-[a-z0-9]+)*" value={form.slug} error={fields.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} />
          <label className="block">Danh mục cha<select className="input mt-2" disabled={hasChildren} value={form.parentId ?? ''} aria-invalid={Boolean(fields.parentId)} onChange={(e) => setForm({ ...form, parentId: e.target.value ? Number(e.target.value) : null })}><option value="">Không có (cấp gốc)</option>{parents.map((p) => <option key={p.id} value={p.id}>{p.name}{p.isActive ? '' : ' (đã ẩn)'}</option>)}</select></label>
          {hasChildren && <p className="text-sm text-stone-600">Danh mục có mục con phải giữ ở cấp gốc.</p>}
          {fields.parentId && <p className="text-red-800">{fields.parentId}</p>}
        </>}
        <p className="text-sm text-stone-600">Trạng thái: {form.isActive ? 'Đang hiện' : 'Đã ẩn'}. Đổi trạng thái bằng nút Ẩn/Hiện trong danh sách.</p>
        <Button type="submit" loading={busy}>Lưu</Button>
      </fieldset></form>
    </Modal>
    <Modal open={statusItem !== null} title="Xác nhận đổi trạng thái" onClose={() => setStatusItem(null)} dismissible={!busy}>
      <div className="space-y-4"><p>{statusItem?.isActive ? 'Ẩn' : 'Hiện'} {title.toLowerCase()} “{statusItem?.name}”?</p>
        {statusError && <ErrorState message={statusError} />}
        <Button loading={busy} onClick={() => void changeStatus()}>Xác nhận</Button>
      </div>
    </Modal>
  </section>
}
