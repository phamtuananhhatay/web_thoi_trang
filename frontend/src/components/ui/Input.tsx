import { useId } from 'react'
import type { ComponentProps } from 'react'

interface InputProps extends ComponentProps<'input'> {
  label: string
  error?: string
  hint?: string
}

export function Input({ label, error, hint, id, className = '',
  'aria-describedby': describedBy, 'aria-invalid': invalid, ...props }: InputProps) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const description = [describedBy, hint && `${inputId}-hint`, error && `${inputId}-error`].filter(Boolean).join(' ')

  return (
    <div className="min-w-0">
      <label htmlFor={inputId} className="mb-2 block font-medium">{label}</label>
      <input {...props} id={inputId} aria-invalid={error ? true : invalid}
        aria-describedby={description || undefined} className={`input ${className}`} />
      {hint && <p id={`${inputId}-hint`} className="mt-2 text-sm text-stone-600">{hint}</p>}
      {error && <p id={`${inputId}-error`} className="mt-2 text-sm text-red-800">{error}</p>}
    </div>
  )
}
