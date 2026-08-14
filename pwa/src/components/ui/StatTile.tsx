import type { LucideIcon } from 'lucide-react'

type Tone = 'neutral' | 'good' | 'critical'

// Status tone rides an icon + label, never color alone.
const toneStyles: Record<Tone, { icon: string; value: string }> = {
  neutral: { icon: 'bg-brand-blue/10 text-brand-blue', value: 'text-brand-navy' },
  good: { icon: 'bg-emerald-100 text-emerald-700', value: 'text-brand-navy' },
  critical: { icon: 'bg-red-100 text-red-700', value: 'text-red-700' },
}

export function StatTile({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'neutral',
}: {
  label: string
  value: string
  hint?: string
  icon: LucideIcon
  tone?: Tone
}) {
  const styles = toneStyles[tone]
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-gray-500">{label}</p>
        <span className={`rounded-lg p-1.5 ${styles.icon}`}>
          <Icon className="h-4 w-4" strokeWidth={2} />
        </span>
      </div>
      {/* Proportional figures (no tabular-nums) — these are standalone display numbers. */}
      <p className={`mt-2 text-xl font-semibold tracking-tight ${styles.value}`}>{value}</p>
      {hint && <p className="mt-0.5 text-xs text-gray-500">{hint}</p>}
    </div>
  )
}
