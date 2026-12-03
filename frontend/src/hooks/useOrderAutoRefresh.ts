import { useEffect } from 'react'
// Chỉ poll đơn chờ khi tab đang hiển thị; mọi trạng thái đều đọc lại khi quay lại tab.
export function useOrderAutoRefresh(refresh: () => void, poll: boolean) {
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined
    const visible = () => document.visibilityState !== 'hidden'
    function schedule() {
      if (timer !== undefined) clearInterval(timer)
      timer = poll && visible() ? setInterval(refresh, 30000) : undefined
    }
    const focus = () => { if (visible()) refresh() }
    const visibility = () => { schedule(); if (visible()) refresh() }
    schedule()
    window.addEventListener('focus', focus)
    document.addEventListener('visibilitychange', visibility)
    return () => { if (timer !== undefined) clearInterval(timer); window.removeEventListener('focus', focus); document.removeEventListener('visibilitychange', visibility) }
  }, [refresh, poll])
}
