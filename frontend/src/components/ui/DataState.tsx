import { LoaderCircle } from 'lucide-react'
import { Button } from './Button'

export function LoadingState({ message = 'Đang tải dữ liệu…' }: { message?: string }) {
  return <div role="status" className="flex items-center gap-3 py-6 text-stone-600"><LoaderCircle size={20} className="animate-spin motion-reduce:animate-none" aria-hidden="true" /><p>{message}</p></div>
}

export function EmptyState({ message = 'Hiện chưa có dữ liệu.' }: { message?: string }) {
  return <p role="status" className="border border-stone-200 bg-white p-6 text-stone-600">{message}</p>
}

export function ErrorState({ message, onRetry, retryLabel = 'Thử lại' }: {
  message: string
  onRetry?: () => void
  retryLabel?: string
}) {
  return <div role="alert" className="border border-red-200 bg-red-50 p-5 text-red-900"><p>{message}</p>{onRetry && <Button variant="secondary" className="mt-4" onClick={onRetry}>{retryLabel}</Button>}</div>
}
