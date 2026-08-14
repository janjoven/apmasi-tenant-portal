export type UtilityType = 'Electricity' | 'Water' | 'Internet'
export type DueStatus = 'Pending' | 'Paid' | 'Overdue'
export type BillType = 'Rent' | 'Utility'

export interface BillingStatement {
  name: string
  bill_type: BillType
  utility_type?: UtilityType
  due_date: string
  amount_due: number
  status: DueStatus
}

export interface LesseePayment {
  name: string
  payment_date: string
  amount: number
  status: 'Pending' | 'Verified' | 'Rejected'
  proof_of_payment?: string
}

/** One payment recorded against a specific billing statement (get_billing_statement). */
export interface BillPayment extends LesseePayment {
  workflow_state: string
}

/** Full detail for a single billing statement — powers the /dues/:name page. */
export interface BillingStatementDetail extends BillingStatement {
  created_on: string
  lessee_id: string
  lessee_name: string | null
  contact_name: string | null
  property_id: string | null
  property_name: string | null
  account_number: string | null
  payments: BillPayment[]
  payments_total: number
  /** Rent bills only — absent (not zero) on Utility bills. */
  basic_rent?: number
  vat_amount?: number
  total_rent_vat_inclusive?: number
  ewt_amount?: number
  net_amount?: number
}

export interface Announcement {
  name: string
  title: string
  message: string
  publish_date: string
}

export interface LesseeOption {
  name: string
  lessee: string
  property_name: string | null
}
