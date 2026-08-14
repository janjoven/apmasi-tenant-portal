import { useMemo } from 'react'
import { Receipt } from 'lucide-react'
import { Card } from '../components/ui/Card'
import { Badge } from '../components/ui/Badge'
import { EmptyState } from '../components/ui/EmptyState'
import { RowCardSkeletonList } from '../components/ui/Skeleton'
import { useMyPaymentHistory } from '../lib/queries'
import { formatCurrency, formatDate, formatMonthGroup } from '../lib/format'
import type { LesseePayment } from '../lib/types'

export function PaymentHistory() {
  const { data: payments, isLoading, error } = useMyPaymentHistory()

  const groups = useMemo(() => {
    const sorted = [...(payments ?? [])].sort((a, b) => (b.payment_date ?? '').localeCompare(a.payment_date ?? ''))
    const byMonth = new Map<string, LesseePayment[]>()
    for (const payment of sorted) {
      const key = payment.payment_date ? formatMonthGroup(payment.payment_date) : 'Undated'
      const bucket = byMonth.get(key)
      if (bucket) bucket.push(payment)
      else byMonth.set(key, [payment])
    }
    return [...byMonth.entries()]
  }, [payments])

  const total = useMemo(
    () => (payments ?? []).reduce((sum, p) => sum + (p.amount ?? 0), 0),
    [payments],
  )

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-brand-navy">Payment History</h1>
        {!isLoading && !error && (payments ?? []).length > 0 && (
          <p className="mt-0.5 text-sm text-gray-500">
            {formatCurrency(total)} across {payments?.length} payment{payments?.length === 1 ? '' : 's'}
          </p>
        )}
      </div>

      {isLoading && <RowCardSkeletonList count={4} />}

      {error && (
        <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          Could not load payment history. Please try again shortly.
        </p>
      )}

      {!isLoading && !error && groups.length === 0 && (
        <EmptyState
          icon={Receipt}
          title="No payments yet"
          description="Payments you submit will appear here once recorded."
        />
      )}

      <div className="space-y-6">
        {!isLoading &&
          groups.map(([month, items]) => (
            <section key={month} className="space-y-2">
              <h2 className="sticky top-0 bg-gray-50 py-1 text-xs font-semibold tracking-wide text-gray-500 uppercase">
                {month}
              </h2>
              <div className="space-y-3">
                {items.map((p) => (
                  <Card key={p.name}>
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="shrink-0 rounded-lg bg-emerald-50 p-2 text-emerald-700">
                          <Receipt className="h-5 w-5" strokeWidth={2} />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-gray-900">{formatDate(p.payment_date)}</p>
                          <p className="truncate text-xs text-gray-400">{p.name}</p>
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1.5">
                        <span className="text-sm font-semibold text-brand-navy">{formatCurrency(p.amount)}</span>
                        <Badge status={p.status} />
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            </section>
          ))}
      </div>
    </div>
  )
}
