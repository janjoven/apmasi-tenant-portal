import { AlertTriangle, CheckCircle2, Clock, FileText, Send, XCircle, type LucideIcon } from 'lucide-react'

type Status = 'Pending' | 'Paid' | 'Overdue' | 'Verified' | 'Rejected' | 'Draft' | 'Submitted' | 'Published'

const styles: Record<Status, string> = {
  Pending: 'bg-amber-100 text-amber-800',
  Paid: 'bg-emerald-100 text-emerald-800',
  Overdue: 'bg-red-100 text-red-800',
  Verified: 'bg-emerald-100 text-emerald-800',
  Rejected: 'bg-red-100 text-red-800',
  Draft: 'bg-gray-100 text-gray-700',
  Submitted: 'bg-blue-100 text-blue-800',
  Published: 'bg-emerald-100 text-emerald-800',
}

// Status never reads by color alone — every badge carries an icon and its label.
const icons: Record<Status, LucideIcon> = {
  Pending: Clock,
  Paid: CheckCircle2,
  Overdue: AlertTriangle,
  Verified: CheckCircle2,
  Rejected: XCircle,
  Draft: FileText,
  Submitted: Send,
  Published: CheckCircle2,
}

export function Badge({ status }: { status: Status }) {
  const Icon = icons[status] ?? FileText
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ${
        styles[status] ?? 'bg-gray-100 text-gray-700'
      }`}
    >
      <Icon className="h-3 w-3" strokeWidth={2.5} />
      {status}
    </span>
  )
}
