import { useEffect, useState } from 'react'
import { getCategories } from '../api/catalog'
import type { Category } from '../types/catalog'
import { toApiError } from '../utils/api-error'

export function useCategories() {
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    getCategories(controller.signal).then((items) => {
      if (!controller.signal.aborted) {
        setCategories(items.filter((item) => item.isActive))
        setLoading(false)
      }
    }).catch((failure: unknown) => {
      if (!controller.signal.aborted) { setError(toApiError(failure).message); setLoading(false) }
    })
    return () => controller.abort()
  }, [attempt])
  function retry() { setError(''); setLoading(true); setAttempt((value) => value + 1) }
  return { categories, loading, error, retry }
}

export type CategoryData = ReturnType<typeof useCategories>
