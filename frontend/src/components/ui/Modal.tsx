import { useEffect, useId, useRef } from 'react'
import type { ReactNode } from 'react'
import { X } from 'lucide-react'
import { Button } from './Button'

interface ModalProps {
  open: boolean
  title: string
  description?: string
  onClose: () => void
  children: ReactNode
  dismissible?: boolean
}

export function Modal({ open, title, description, onClose, children, dismissible = true }: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const descriptionId = useId()

  useEffect(() => {
    const dialog = dialogRef.current
    if (!open || !dialog) return
    const previousFocus = document.activeElement
    dialog.showModal()
    return () => {
      dialog.close()
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus()
    }
  }, [open])

  return (
    <dialog ref={dialogRef} aria-labelledby={titleId} aria-describedby={description ? descriptionId : undefined}
      aria-modal="true" className="modal"
      onKeyDown={(event) => {
        if (event.key !== 'Tab') return
        const dialog = event.currentTarget
        const controls = [...dialog.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')]
          .filter(element => element.getClientRects().length > 0 && element.tabIndex >= 0)
        const first = controls[0], last = controls.at(-1)
        if (!first || !last) { event.preventDefault(); dialog.focus(); return }
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
      }}
      onCancel={(event) => { event.preventDefault(); if (dismissible) onClose() }}>
      <div className="flex items-start justify-between gap-4">
        <h2 id={titleId} className="min-w-0 break-words text-2xl font-medium">{title}</h2>
        {dismissible && <Button variant="ghost" aria-label="Đóng hộp thoại" onClick={onClose}><X size={20} aria-hidden="true" /></Button>}
      </div>
      {description && <p id={descriptionId} className="mt-3 text-stone-600">{description}</p>}
      <div className="mt-6">{children}</div>
    </dialog>
  )
}
