import { Fragment } from 'react'
import { Button } from './Button'

interface PaginationProps {
  page: number
  totalPages: number
  onPageChange: (page: number) => void
  disabled?: boolean
}

export function Pagination({ page, totalPages, onPageChange, disabled = false }: PaginationProps) {
  if (!Number.isInteger(totalPages) || totalPages <= 1 || !Number.isInteger(page)) return null
  const currentPage = Math.max(0, Math.min(page, totalPages - 1))
  const start = Math.max(0, Math.min(currentPage - 2, totalPages - 5))
  const windowPages = Array.from({ length: Math.min(5, totalPages) }, (_, index) => start + index)
  const pages = [...new Set([0, ...windowPages, totalPages - 1])].sort((a, b) => a - b)

  return (
    <nav aria-label="Phân trang" className="flex flex-wrap items-center justify-center gap-2">
      <Button variant="secondary" disabled={disabled || currentPage === 0} onClick={() => onPageChange(currentPage - 1)}>Trang trước</Button>
      {pages.map((item, index) => (
        <Fragment key={item}>
          {index > 0 && item - pages[index - 1] > 1 && <span aria-hidden="true" className="px-1">…</span>}
          <Button variant={item === currentPage ? 'primary' : 'secondary'}
            aria-label={`Trang ${item + 1}`} aria-current={item === currentPage ? 'page' : undefined}
            disabled={disabled} onClick={() => { if (item !== currentPage) onPageChange(item) }}>
            {item + 1}
          </Button>
        </Fragment>
      ))}
      <Button variant="secondary" disabled={disabled || currentPage === totalPages - 1} onClick={() => onPageChange(currentPage + 1)}>Trang sau</Button>
    </nav>
  )
}
