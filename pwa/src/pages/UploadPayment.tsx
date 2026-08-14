import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { AlertCircle } from 'lucide-react'
import { Button } from '../components/ui/Button'
import { FileUploadField } from '../components/ui/FileUploadField'
import { useToast } from '../components/ui/Toast'
import { uploadFile, postMethod, FrappeApiError } from '../lib/frappeClient'
import { useMyDues } from '../lib/queries'
import { formatCurrency, formatDate } from '../lib/format'

const today = new Date().toISOString().slice(0, 10)

const inputClass =
  'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm transition-colors focus:border-brand-orange focus:ring-2 focus:ring-brand-orange/20 focus:outline-none'

export function UploadPayment() {
  const { data: dues } = useMyDues()
  const unpaid = (dues ?? []).filter((d) => d.status !== 'Paid')
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const toast = useToast()
  const [searchParams] = useSearchParams()
  const requestedBill = searchParams.get('bill') ?? ''

  const [billingStatement, setBillingStatement] = useState('')
  const [amount, setAmount] = useState('')
  const [paymentDate, setPaymentDate] = useState(today)
  const [file, setFile] = useState<File | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const selected = unpaid.find((d) => d.name === billingStatement)

  function selectStatement(name: string) {
    setBillingStatement(name)
    // Prefill the amount with what's actually owed — tenants overwhelmingly pay in full.
    const due = unpaid.find((d) => d.name === name)
    if (due && !amount) setAmount(String(due.amount_due ?? ''))
  }

  // Preselect the bill a tenant arrived with from a billing statement's detail page
  // (/payments/upload?bill=<name>). The dropdown's options load async, so this waits
  // for `dues`; the ref makes it a one-shot even under StrictMode's double-invoke.
  // Sets state directly (rather than calling selectStatement) so the effect doesn't
  // depend on a function that's recreated every render.
  const presetApplied = useRef(false)
  useEffect(() => {
    if (presetApplied.current || !requestedBill || !dues) return
    // Only preselect a bill actually in the dropdown — the list excludes Paid bills,
    // and a stale/foreign ?bill= must not lock the select onto a blank value.
    const match = dues.find((d) => d.name === requestedBill && d.status !== 'Paid')
    if (!match) return
    presetApplied.current = true
    setBillingStatement(match.name)
    setAmount((current) => current || String(match.amount_due ?? ''))
  }, [dues, requestedBill])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!file) {
      setError('Please attach proof of payment.')
      return
    }
    setError(null)
    setSubmitting(true)
    try {
      // custom_proof_of_payment is a dedicated Attach field on Lessee Payment —
      // upload first, then create the record with the file URL in one call.
      const uploaded = await uploadFile(file)
      await postMethod<string>('lease_management.api.submit_proof_of_payment', {
        billing_statement: billingStatement,
        amount: Number(amount),
        payment_date: paymentDate,
        file_url: uploaded.file_url,
      })

      await queryClient.invalidateQueries({ queryKey: ['my-payment-history'] })
      await queryClient.invalidateQueries({ queryKey: ['my-dues'] })
      // my-dues doesn't prefix-match either of these — invalidate them explicitly so
      // the Utility Dues page and the bill's own detail page don't show stale status.
      await queryClient.invalidateQueries({ queryKey: ['my-utility-dues'] })
      await queryClient.invalidateQueries({ queryKey: ['billing-statement', billingStatement] })
      toast.success('Payment submitted — pending verification.')
      navigate(requestedBill ? `/dues/${encodeURIComponent(billingStatement)}` : '/history')
    } catch (err) {
      setError(err instanceof FrappeApiError ? err.message : 'Could not submit payment. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-md space-y-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-brand-navy">Upload Proof of Payment</h1>
        <p className="mt-0.5 text-sm text-gray-500">
          Submit your deposit slip and we'll verify it against your bill.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Billing statement</label>
          <select
            value={billingStatement}
            onChange={(e) => selectStatement(e.target.value)}
            required
            className={inputClass}
          >
            <option value="" disabled>
              Select a due
            </option>
            {unpaid.map((d) => (
              <option key={d.name} value={d.name}>
                {d.bill_type === 'Utility' ? d.utility_type : 'Rent'} · {formatCurrency(d.amount_due)} · due{' '}
                {formatDate(d.due_date)}
              </option>
            ))}
          </select>
          {selected && <p className="mt-1 text-xs text-gray-500">{selected.name}</p>}
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Amount paid</label>
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-gray-400">
              ₱
            </span>
            <input
              type="number"
              step="0.01"
              min="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
              className={`${inputClass} pl-7`}
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Date paid</label>
          <input
            type="date"
            value={paymentDate}
            onChange={(e) => setPaymentDate(e.target.value)}
            required
            max={today}
            className={inputClass}
          />
        </div>

        <FileUploadField label="Proof of payment" onChange={setFile} />

        {error && (
          <p className="flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            {error}
          </p>
        )}

        <Button type="submit" disabled={submitting} className="w-full">
          {submitting ? 'Submitting…' : 'Submit payment'}
        </Button>
      </form>
    </div>
  )
}
