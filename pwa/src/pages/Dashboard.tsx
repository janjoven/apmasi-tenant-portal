import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, CalendarClock, CheckCircle2, Wallet } from 'lucide-react'
import { StatTile } from '../components/ui/StatTile'
import { EmptyState } from '../components/ui/EmptyState'
import { RowCardSkeletonList, StatTileSkeleton } from '../components/ui/Skeleton'
import { DueRow } from '../components/DueRow'
import { Button } from '../components/ui/Button'
import { useMyDues } from '../lib/queries'
import { useAuth } from '../context/AuthContext'
import { formatCurrencyCompact, formatDateShort, relativeDueLabel } from '../lib/format'

export function Dashboard() {
  const { data: dues, isLoading, error } = useMyDues()
  const { profile } = useAuth()

  const { unpaid, overdueCount, totalDue, nextDue, upcoming } = useMemo(() => {
    const all = dues ?? []
    const unpaid = all.filter((d) => d.status !== 'Paid')
    const sorted = [...unpaid].sort((a, b) => a.due_date.localeCompare(b.due_date))
    return {
      unpaid,
      overdueCount: unpaid.filter((d) => d.status === 'Overdue').length,
      totalDue: unpaid.reduce((sum, d) => sum + (d.amount_due ?? 0), 0),
      nextDue: sorted[0] ?? null,
      upcoming: sorted.slice(0, 5),
    }
  }, [dues])

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <p className="text-sm text-gray-500">Welcome back</p>
        {/* Tenant names are long registered company names — clamp so they never dominate. */}
        <h1 className="line-clamp-2 text-lg font-semibold tracking-tight text-brand-navy">
          {profile?.lessee_name ?? 'Dashboard'}
        </h1>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <StatTileSkeleton />
          <StatTileSkeleton />
          <StatTileSkeleton />
        </div>
      ) : (
        !error && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <StatTile
              label="Total outstanding"
              value={formatCurrencyCompact(totalDue)}
              hint={`${unpaid.length} unpaid bill${unpaid.length === 1 ? '' : 's'}`}
              icon={Wallet}
            />
            <StatTile
              label="Overdue"
              value={String(overdueCount)}
              hint={overdueCount > 0 ? 'Needs attention' : 'None overdue'}
              icon={overdueCount > 0 ? AlertTriangle : CheckCircle2}
              tone={overdueCount > 0 ? 'critical' : 'good'}
            />
            {/* Spans the full row on mobile's 2-col grid so it isn't left orphaned. */}
            <div className="col-span-2 sm:col-span-1">
              <StatTile
                // "Next due" alongside "62 days overdue" reads as a contradiction —
                // relabel when the earliest unpaid bill is already past its date.
                label={nextDue?.status === 'Overdue' ? 'Oldest unpaid' : 'Next due'}
                value={nextDue ? formatDateShort(nextDue.due_date) : '—'}
                hint={nextDue ? relativeDueLabel(nextDue.due_date) : 'Nothing scheduled'}
                icon={CalendarClock}
                tone="neutral"
              />
            </div>
          </div>
        )
      )}

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-gray-900">Upcoming dues</h2>
          <Link to="/payments/upload">
            <Button className="text-xs">Upload payment</Button>
          </Link>
        </div>

        {isLoading && <RowCardSkeletonList />}

        {error && (
          <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            Could not load your dues. Pull down to refresh or try again shortly.
          </p>
        )}

        {!isLoading && !error && upcoming.length === 0 && (
          <EmptyState
            icon={CheckCircle2}
            title="You're all caught up"
            description="No outstanding dues on your account right now."
          />
        )}

        <div className="space-y-3">
          {!isLoading && upcoming.map((due) => <DueRow key={due.name} due={due} />)}
        </div>
      </section>
    </div>
  )
}
