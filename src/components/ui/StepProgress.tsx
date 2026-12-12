/** "Question 2 of 3" as text plus a bar. */
export function StepProgress({ step, total, label }: { step: number; total: number; label: string }) {
  return (
    <div className="space-y-2">
      <p className="text-eyebrow text-muted">{label}</p>
      <div className="flex gap-1.5" aria-hidden>
        {Array.from({ length: total }, (_, i) => (
          <span
            key={i}
            className={`h-1.5 flex-1 rounded-full transition-colors duration-[var(--dur-base)] ${i < step ? 'bg-accent' : 'bg-line'}`}
          />
        ))}
      </div>
    </div>
  )
}
