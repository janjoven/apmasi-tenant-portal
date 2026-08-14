import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'

const LABELS: Record<string, string> = {
  '/': 'Dashboard',
  '/dues/rent': 'Rent Dues',
  '/dues/utility': 'Utility Dues',
}

/**
 * A real link back to the list a card was opened from, not `navigate(-1)` — that
 * would walk the user out of the PWA entirely when the page is the first history
 * entry (deep link, refresh, installed-app cold start).
 */
export function BackLink({ to }: { to: string }) {
  return (
    <Link
      to={to}
      className="-ml-1 inline-flex items-center gap-1 rounded-lg px-1 py-1 text-sm font-medium text-gray-500 transition-colors hover:text-brand-navy"
    >
      <ArrowLeft className="h-4 w-4" strokeWidth={2} />
      Back to {LABELS[to.split('?')[0]] ?? 'dues'}
    </Link>
  )
}
