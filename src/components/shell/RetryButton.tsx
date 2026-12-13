'use client'

import { useEffect } from 'react'
import { Button } from '@/components/ui/Button'

/** Reloads the page the student wanted; also does it by itself when the network comes back. */
export function RetryButton({ label }: { label: string }) {
  useEffect(() => {
    const reload = () => location.reload()
    window.addEventListener('online', reload)
    return () => window.removeEventListener('online', reload)
  }, [])
  return (
    <Button size="lg" onClick={() => location.reload()}>
      {label}
    </Button>
  )
}
