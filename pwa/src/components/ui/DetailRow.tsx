import type { ReactNode } from 'react'

export function DetailList({ children }: { children: ReactNode }) {
  return <dl className="divide-y divide-gray-100">{children}</dl>
}

export function DetailRow({ label, value }: { label: string; value?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
      <dt className="shrink-0 text-sm text-gray-500">{label}</dt>
      {/* Right-aligned and wraps — property names and workflow-stage labels run long. */}
      <dd className="min-w-0 text-right text-sm font-medium break-words text-gray-900">{value ?? '—'}</dd>
    </div>
  )
}
