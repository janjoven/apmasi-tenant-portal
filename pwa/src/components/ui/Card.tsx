import type { HTMLAttributes } from 'react'

type Accent = 'none' | 'overdue' | 'due-soon'

const accents: Record<Accent, string> = {
  none: 'border-gray-200',
  overdue: 'border-gray-200 border-l-4 border-l-red-500',
  'due-soon': 'border-gray-200 border-l-4 border-l-brand-orange',
}

export function Card({
  accent = 'none',
  className = '',
  ...props
}: HTMLAttributes<HTMLDivElement> & { accent?: Accent }) {
  return (
    <div
      className={`rounded-xl border bg-white p-4 shadow-sm transition-shadow ${accents[accent]} ${className}`}
      {...props}
    />
  )
}
