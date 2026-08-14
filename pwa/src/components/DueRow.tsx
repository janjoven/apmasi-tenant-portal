import { Link, useLocation } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { Card } from './ui/Card'
import { Badge } from './ui/Badge'
import { formatCurrency, formatDate, relativeDueLabel } from '../lib/format'
import { dueIcon } from '../lib/dues'
import type { BillingStatement } from '../lib/types'

export function DueRow({ due, showType = true }: { due: BillingStatement; showType?: boolean }) {
  const { Icon, className } = dueIcon(due)
  const isOverdue = due.status === 'Overdue'
  const label = due.bill_type === 'Utility' ? (due.utility_type ?? 'Utility') : 'Rent'
  const location = useLocation()

  return (
    <Link
      to={`/dues/${encodeURIComponent(due.name)}`}
      // Lets the detail page's back link return here — this row renders from 3 different lists.
      state={{ from: location.pathname + location.search }}
      // Without this the card reads as one run-on string to assistive tech.
      aria-label={`${label} bill ${due.name}, ${formatCurrency(due.amount_due)}, ${due.status}, due ${formatDate(due.due_date)}`}
      className="block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-orange"
    >
      <Card accent={isOverdue ? 'overdue' : 'none'} className="hover:shadow-md active:bg-gray-50">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className={`shrink-0 rounded-lg p-2 ${className}`}>
              <Icon className="h-5 w-5" strokeWidth={2} />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-gray-900">
                {showType ? label : due.name}
              </p>
              {/* Wraps rather than truncates — "62 days overdue" is the point of the row. */}
              <p className="text-xs text-gray-500">
                {formatDate(due.due_date)}
                {due.status !== 'Paid' && (
                  <span className={isOverdue ? 'font-medium text-red-600' : ''}> · {relativeDueLabel(due.due_date)}</span>
                )}
              </p>
              {showType && <p className="truncate text-xs text-gray-400">{due.name}</p>}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <div className="flex flex-col items-end gap-1.5">
              <span className="text-sm font-semibold text-brand-navy">{formatCurrency(due.amount_due)}</span>
              <Badge status={due.status} />
            </div>
            <ChevronRight className="h-4 w-4 text-gray-300" strokeWidth={2} aria-hidden="true" />
          </div>
        </div>
      </Card>
    </Link>
  )
}
