import type { ComponentProps } from 'react'
import { LoaderCircle } from 'lucide-react'

interface ButtonProps extends ComponentProps<'button'> {
  variant?: 'primary' | 'secondary' | 'ghost'
  loading?: boolean
  loadingText?: string
}

export function Button({
  variant = 'primary', loading = false, loadingText = 'Đang xử lý…',
  disabled, type = 'button', className = '', children, ...props
}: ButtonProps) {
  return (
    <button {...props} type={type} disabled={disabled || loading} aria-busy={loading || undefined}
      className={`button button-${variant} ${className}`}>
      {loading && <LoaderCircle size={16} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />}
      {loading ? loadingText : children}
    </button>
  )
}
