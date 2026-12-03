import { useNavigate } from 'react-router'
import type { FormEvent } from 'react'
import { Input } from '../ui/Input'
import { Button } from '../ui/Button'
import { Search } from 'lucide-react'

export function SearchForm({ onSearch }: { onSearch?: () => void }) {
  const navigate = useNavigate()
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const keyword = String(new FormData(event.currentTarget).get('keyword') ?? '').trim()
    navigate(keyword ? `/shop?${new URLSearchParams({ keyword })}` : '/shop')
    onSearch?.()
  }
  return <form role="search" onSubmit={submit} className="flex min-w-0 items-end gap-2">
    <div className="min-w-0 flex-1"><Input name="keyword" label="Tìm sản phẩm" type="search" placeholder="Tên sản phẩm…" /></div>
    <Button variant="secondary" type="submit" aria-label="Tìm kiếm"><Search size={18} aria-hidden="true" /></Button>
  </form>
}
