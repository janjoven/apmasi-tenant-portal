import { Building2, Droplets, Wifi, Zap, type LucideIcon } from 'lucide-react'
import type { BillingStatement, UtilityType } from './types'

const utilityIcons: Record<UtilityType, LucideIcon> = {
  Electricity: Zap,
  Water: Droplets,
  Internet: Wifi,
}

const utilityIconStyles: Record<UtilityType, string> = {
  Electricity: 'bg-amber-100 text-amber-700',
  Water: 'bg-sky-100 text-sky-700',
  Internet: 'bg-violet-100 text-violet-700',
}

/** Icon + tint for a bill — shared between DueRow and BillingStatementDetail so the
 * two never drift out of sync on what a Rent vs. Utility bill looks like. */
export function dueIcon(due: Pick<BillingStatement, 'bill_type' | 'utility_type'>): {
  Icon: LucideIcon
  className: string
} {
  if (due.bill_type === 'Utility' && due.utility_type) {
    return { Icon: utilityIcons[due.utility_type], className: utilityIconStyles[due.utility_type] }
  }
  return { Icon: Building2, className: 'bg-brand-blue/10 text-brand-blue' }
}

/**
 * Actionable bills first (unpaid, most overdue at the top), settled ones after
 * (most recent first). A plain date sort buries the overdue items a tenant
 * actually needs to act on at the bottom of the list.
 */
export function sortDuesByUrgency(dues: BillingStatement[]): BillingStatement[] {
  return [...dues].sort((a, b) => {
    const aPaid = a.status === 'Paid'
    const bPaid = b.status === 'Paid'
    if (aPaid !== bPaid) return aPaid ? 1 : -1
    return aPaid ? b.due_date.localeCompare(a.due_date) : a.due_date.localeCompare(b.due_date)
  })
}
