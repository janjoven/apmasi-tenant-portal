import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Building2 } from 'lucide-react'
import { EmptyState } from '../components/ui/EmptyState'
import { RowCardSkeletonList } from '../components/ui/Skeleton'
import { DueRow } from '../components/DueRow'
import { Button } from '../components/ui/Button'
import { useMyDues } from '../lib/queries'
import { formatCurrency } from '../lib/format'
import { sortDuesByUrgency } from '../lib/dues'

const filters = ['All', 'Overdue', 'Pending', 'Paid'] as const
type Filter = (typeof filters)[number]

export function RentDues() {
  const { data: dues, isLoading, error } = useMyDues()
  const [filter, setFilter] = useState<Filter>('All')

  const { rentDues, visible, outstanding } = useMemo(() => {
    const rentDues = (dues ?? []).filter((d) => d.bill_type === 'Rent')
    const sorted = sortDuesByUrgency(rentDues)
    return {
      rentDues,
      visible: filter === 'All' ? sorted : sorted.filter((d) => d.status === filter),
      outstanding: rentDues.filter((d) => d.status !== 'Paid').reduce((sum, d) => sum + (d.amount_due ?? 0), 0),
    }
  }, [dues, filter])

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-brand-navy">Rent Dues</h1>
          {!isLoading && !error && (
            <p className="mt-0.5 text-sm text-gray-500">
              {formatCurrency(outstanding)} outstanding across {rentDues.length} bill
              {rentDues.length === 1 ? '' : 's'}
            </p>
          )}
        </div>
        <Link to="/payments/upload" className="shrink-0">
          <Button>Upload payment</Button>
        </Link>
      </div>

      <div className="flex gap-1 overflow-x-auto rounded-lg bg-gray-100 p-1">
        {filters.map((f) => {
          const count = f === 'All' ? rentDues.length : rentDues.filter((d) => d.status === f).length
          return (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`flex-1 rounded-md px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors ${
                filter === f ? 'bg-white text-brand-navy shadow-sm' : 'text-gray-500 hover:text-brand-navy'
              }`}
            >
              {f}
              {count > 0 && <span className="ml-1 text-xs text-gray-400">{count}</span>}
            </button>
          )
        })}
      </div>

      {isLoading && <RowCardSkeletonList />}

      {error && (
        <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          Could not load rent dues. Please try again shortly.
        </p>
      )}

      {!isLoading && !error && visible.length === 0 && (
        <EmptyState
          icon={Building2}
          title={filter === 'All' ? 'No rent dues on record' : `No ${filter.toLowerCase()} rent dues`}
          description={filter === 'All' ? 'Rent bills will appear here once issued.' : 'Try a different filter.'}
        />
      )}

      <div className="space-y-3">
        {!isLoading && visible.map((due) => <DueRow key={due.name} due={due} showType={false} />)}
      </div>
    </div>
  )
}
