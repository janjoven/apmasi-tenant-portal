import { useMemo } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { FileQuestion, Receipt, ShieldAlert } from 'lucide-react'
import { Card } from '../components/ui/Card'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { EmptyState } from '../components/ui/EmptyState'
import { Skeleton } from '../components/ui/Skeleton'
import { DetailList, DetailRow } from '../components/ui/DetailRow'
import { BackLink } from '../components/ui/BackLink'
import { useBillingStatement } from '../lib/queries'
import { dueIcon } from '../lib/dues'
import { formatCurrency, formatDate, relativeDueLabel } from '../lib/format'
import { FrappeApiError } from '../lib/frappeClient'
import type { BillPayment } from '../lib/types'

export function BillingStatementDetail() {
  const { name: rawName } = useParams()
  const location = useLocation()

  // React Router re-escapes a decoded '/' inside a param back to %2F, so a
  // slash-bearing docname needs a second decode to become the real name again.
  // No-op for plain names; the try/catch guards a malformed '%' in a typed URL.
  const name = useMemo(() => {
    try {
      return decodeURIComponent(rawName ?? '')
    } catch {
      return rawName ?? ''
    }
  }, [rawName])

  const { data: bill, isLoading, error } = useBillingStatement(name)

  const from =
    (location.state as { from?: string } | null)?.from ??
    (bill?.bill_type === 'Utility' ? '/dues/utility' : '/dues/rent')

  const { Icon, className } = bill ? dueIcon(bill) : { Icon: Receipt, className: '' }
  const isOverdue = bill?.status === 'Overdue'
  const label = bill ? (bill.bill_type === 'Utility' ? (bill.utility_type ?? 'Utility') : 'Rent') : ''

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <BackLink to={from} />

      {isLoading && (
        <div className="space-y-4">
          <Card>
            <Skeleton className="h-4 w-24" />
            <Skeleton className="mt-3 h-8 w-40" />
            <Skeleton className="mt-2 h-3 w-56" />
          </Card>
          <Card>
            <div className="space-y-3">
              {Array.from({ length: 5 }, (_, i) => (
                <Skeleton key={i} className="h-3 w-full" />
              ))}
            </div>
          </Card>
        </div>
      )}

      {error instanceof FrappeApiError && error.status === 404 && (
        <EmptyState
          icon={FileQuestion}
          title="Billing statement not found"
          description="This bill may have been cancelled or removed."
          action={
            <Link to="/dues/rent">
              <Button>View rent dues</Button>
            </Link>
          }
        />
      )}

      {error instanceof FrappeApiError && error.status === 403 && (
        <EmptyState
          icon={ShieldAlert}
          title="Not available"
          description="This billing statement isn't on your account."
        />
      )}

      {error && !(error instanceof FrappeApiError && (error.status === 404 || error.status === 403)) && (
        <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          Could not load this billing statement. Please try again shortly.
        </p>
      )}

      {!isLoading && !error && bill && (
        <>
          <Card accent={isOverdue ? 'overdue' : 'none'}>
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <span className={`shrink-0 rounded-lg p-2 ${className}`}>
                  <Icon className="h-5 w-5" strokeWidth={2} />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-gray-900">
                    {label} · {bill.name}
                  </p>
                  <p className="text-xs text-gray-500">
                    {formatDate(bill.due_date)}
                    {bill.status !== 'Paid' && (
                      <span className={isOverdue ? 'font-medium text-red-600' : ''}>
                        {' '}
                        · {relativeDueLabel(bill.due_date)}
                      </span>
                    )}
                  </p>
                </div>
              </div>
              <Badge status={bill.status} />
            </div>

            <p className="mt-4 text-2xl font-semibold text-brand-navy">{formatCurrency(bill.amount_due)}</p>

            {bill.status !== 'Paid' && (
              <Link to={`/payments/upload?bill=${encodeURIComponent(bill.name)}`} className="mt-4 block">
                <Button className="w-full">Upload payment</Button>
              </Link>
            )}
          </Card>

          <Card>
            <h2 className="mb-1 text-sm font-semibold text-gray-900">Bill details</h2>
            <DetailList>
              <DetailRow label="Statement no." value={bill.name} />
              <DetailRow label="Lessee" value={bill.lessee_name} />
              <DetailRow label="Bill type" value={bill.bill_type === 'Utility' ? bill.utility_type : 'Rent'} />
              <DetailRow label="Billed Date" value={formatDate(bill.created_on)} />
              <DetailRow label="Due date" value={formatDate(bill.due_date)} />
              {bill.bill_type === 'Utility' && bill.account_number && (
                <DetailRow label="Account no." value={bill.account_number} />
              )}
              {bill.bill_type === 'Rent' && bill.basic_rent != null && (
                <>
                  <DetailRow label="Monthly Basic Rent" value={formatCurrency(bill.basic_rent)} />
                  <DetailRow label="VAT Amount" value={formatCurrency(bill.vat_amount!)} />
                  <DetailRow
                    label="Total Rent (VAT Inclusive)"
                    value={formatCurrency(bill.total_rent_vat_inclusive!)}
                  />
                  <DetailRow label="EWT Amount" value={formatCurrency(bill.ewt_amount!)} />
                  <DetailRow label="Net Amount" value={formatCurrency(bill.net_amount!)} />
                </>
              )}
              <DetailRow label="Amount due" value={formatCurrency(bill.amount_due)} />
            </DetailList>
          </Card>

          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-gray-900">Payments applied</h2>

            {bill.payments.length === 0 &&
              (bill.status === 'Paid' ? (
                <p className="rounded-lg bg-gray-50 px-4 py-3 text-sm text-gray-500">
                  This bill is settled. No individual payment records are linked to it.
                </p>
              ) : (
                <EmptyState
                  icon={Receipt}
                  title="No payments yet"
                  description="Payments you submit will appear here."
                />
              ))}

            {bill.payments.length > 0 && (
              <>
                <div className="space-y-3">
                  {bill.payments.map((payment) => (
                    <PaymentRow key={payment.name} payment={payment} />
                  ))}
                </div>
                <p className="text-xs text-gray-500">
                  {formatCurrency(bill.payments_total)} recorded across {bill.payments.length} payment
                  {bill.payments.length === 1 ? '' : 's'}
                </p>
              </>
            )}
          </section>
        </>
      )}
    </div>
  )
}

function PaymentRow({ payment }: { payment: BillPayment }) {
  return (
    <Card>
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="shrink-0 rounded-lg bg-gray-100 p-2 text-gray-500">
            <Receipt className="h-5 w-5" strokeWidth={2} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-gray-900">{formatDate(payment.payment_date)}</p>
            <p className="truncate text-xs text-gray-400">{payment.name}</p>
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          <span className="text-sm font-semibold text-brand-navy">{formatCurrency(payment.amount)}</span>
          <Badge status={payment.status} />
        </div>
      </div>
      {payment.proof_of_payment && (
        <a
          href={payment.proof_of_payment}
          target="_blank"
          rel="noreferrer"
          className="mt-2 inline-block text-xs font-medium text-brand-blue hover:underline"
        >
          View proof
        </a>
      )}
    </Card>
  )
}
