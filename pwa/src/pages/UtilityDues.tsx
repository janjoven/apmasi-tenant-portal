import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Droplets, Wifi, Zap, type LucideIcon } from 'lucide-react'
import { EmptyState } from '../components/ui/EmptyState'
import { RowCardSkeletonList } from '../components/ui/Skeleton'
import { DueRow } from '../components/DueRow'
import { Button } from '../components/ui/Button'
import { useMyUtilityDues } from '../lib/queries'
import { formatCurrency } from '../lib/format'
import { sortDuesByUrgency } from '../lib/dues'
import type { UtilityType } from '../lib/types'

const utilities: { type: UtilityType; icon: LucideIcon }[] = [
  { type: 'Electricity', icon: Zap },
  { type: 'Water', icon: Droplets },
  { type: 'Internet', icon: Wifi },
]

export function UtilityDues() {
  const [active, setActive] = useState<UtilityType>('Electricity')
  const { data: dues, isLoading, error } = useMyUtilityDues(active)

  const { visible, outstanding } = useMemo(() => {
    const list = sortDuesByUrgency(dues ?? [])
    return {
      visible: list,
      outstanding: list.filter((d) => d.status !== 'Paid').reduce((sum, d) => sum + (d.amount_due ?? 0), 0),
    }
  }, [dues])

  const ActiveIcon = utilities.find((u) => u.type === active)?.icon ?? Zap

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-brand-navy">Utility Dues</h1>
          {!isLoading && !error && (
            <p className="mt-0.5 text-sm text-gray-500">
              {formatCurrency(outstanding)} outstanding in {active.toLowerCase()}
            </p>
          )}
        </div>
        <Link to="/payments/upload" className="shrink-0">
          <Button>Upload payment</Button>
        </Link>
      </div>

      <div className="flex gap-1 rounded-lg bg-gray-100 p-1">
        {utilities.map(({ type, icon: Icon }) => (
          <button
            key={type}
            onClick={() => setActive(type)}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-sm font-medium transition-colors ${
              active === type ? 'bg-white text-brand-navy shadow-sm' : 'text-gray-500 hover:text-brand-navy'
            }`}
          >
            <Icon className="h-4 w-4" strokeWidth={2} />
            <span className="truncate">{type}</span>
          </button>
        ))}
      </div>

      {isLoading && <RowCardSkeletonList />}

      {error && (
        <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          Could not load utility dues. Please try again shortly.
        </p>
      )}

      {!isLoading && !error && visible.length === 0 && (
        <EmptyState
          icon={ActiveIcon}
          title={`No ${active.toLowerCase()} dues`}
          description={`You have no ${active.toLowerCase()} bills on record.`}
        />
      )}

      <div className="space-y-3">
        {!isLoading && visible.map((due) => <DueRow key={due.name} due={due} showType={false} />)}
      </div>
    </div>
  )
}
