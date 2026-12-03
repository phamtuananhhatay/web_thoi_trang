type ExpiryListener = (token: string, message: string) => void
const listeners = new Set<ExpiryListener>()

export function subscribeToSessionExpiry(listener: ExpiryListener): () => void {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function reportSessionExpiry(token: string, message: string): void {
  for (const listener of listeners) listener(token, message)
}
