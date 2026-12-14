'use client'

import { Button } from '@/components/ui/Button'

export function PrintButton({ label }: { label: string }) {
  return (
    <Button
      onClick={() => {
        // Folded sections (<details>) must be open on paper / in the saved PDF.
        document.querySelectorAll('details').forEach((d) => (d.open = true))
        window.print()
      }}
    >
      {label}
    </Button>
  )
}
