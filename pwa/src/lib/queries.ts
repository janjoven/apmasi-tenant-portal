import { useQuery } from '@tanstack/react-query'
import { callMethod, FrappeApiError } from './frappeClient'
import type { Announcement, BillingStatement, BillingStatementDetail, LesseeOption, LesseePayment, UtilityType } from './types'

// Dues/payment data must always be fresh — never served from a stale cache.
const FINANCIAL_QUERY_OPTS = { staleTime: 0, refetchOnWindowFocus: true } as const

export function useMyDues() {
  return useQuery({
    queryKey: ['my-dues'],
    queryFn: () => callMethod<BillingStatement[]>('lease_management.api.get_my_dues'),
    ...FINANCIAL_QUERY_OPTS,
  })
}

export function useMyUtilityDues(utilityType?: UtilityType) {
  return useQuery({
    queryKey: ['my-utility-dues', utilityType],
    queryFn: () => callMethod<BillingStatement[]>('lease_management.api.get_my_utility_dues', { utility_type: utilityType ?? '' }),
    ...FINANCIAL_QUERY_OPTS,
  })
}

export function useBillingStatement(name: string) {
  return useQuery({
    queryKey: ['billing-statement', name],
    queryFn: () => callMethod<BillingStatementDetail>('lease_management.api.get_billing_statement', { name }),
    enabled: Boolean(name),
    // 403/404 are terminal — the default retry would just double the wait before the
    // not-found/forbidden state renders.
    retry: (failureCount, error) =>
      !(error instanceof FrappeApiError && (error.status === 403 || error.status === 404)) && failureCount < 1,
    ...FINANCIAL_QUERY_OPTS,
  })
}

export function useMyPaymentHistory() {
  return useQuery({
    queryKey: ['my-payment-history'],
    queryFn: () => callMethod<LesseePayment[]>('lease_management.api.get_my_payment_history'),
    ...FINANCIAL_QUERY_OPTS,
  })
}

export function useAnnouncements() {
  return useQuery({
    queryKey: ['announcements'],
    queryFn: () => callMethod<Announcement[]>('lease_management.api.get_my_announcements'),
    staleTime: 5 * 60 * 1000,
  })
}

export function useLesseesForUtility(utilityType: UtilityType) {
  return useQuery({
    queryKey: ['lessees-for-utility', utilityType],
    queryFn: () => callMethod<LesseeOption[]>('lease_management.api.get_lessees_for_utility_reading', { utility_type: utilityType }),
    staleTime: 5 * 60 * 1000,
  })
}
