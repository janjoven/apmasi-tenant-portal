# ERPNext Server-Side Implementation Guide — Lease Management System

Standalone guide for whoever builds the `lease_management` Frappe app changes needed by the APPMASI Tenant Portal PWA. This is Phase 1+ backend work; see `docs/PLAN.md` for the overall project plan and phased delivery order.

## A.0 Confirmed real field reference (from live inspection of egss.amlgroupofcompanies.com)

There is no `Lease`/`Customer`/`Property`/`Unit` doctype. The tenant/contract record is **`Lessee`** (e.g. `LSE-0001`), and property is just a text field on it. Verified via read-only REST calls against production data:

**`Lessee`** — `name` (LSE-xxxx) · `lessee` (company name) · `lessee_name` (contact person) · `custom_status` (`ACTIVE`) · `contract_amount` · `property_id` / `property_name` (plain text, no link doctype) · `custom_with_electricity` / `custom_with_water` / `custom_with_internet` (flags) · `custom_electricity_account_number` / `custom_water_account_number` / `custom_internet_account_number`. **No login-linking field exists yet** — see A.11.

**`Lease Billing Statement`** — `name` · `lessee_id` (Link → Lessee) · `custom_payment_type` (`"Space or Rent"` or `"Utility"`) · `custom_utilities` (`Electricity`/`Water`/`Internet`, populated only when `custom_payment_type = "Utility"`) · `date_of_payment` (this is actually the **due date**, confirmed against live data: today's pending bills show `date_of_payment` = today/yesterday) · `total_payable_amount` (amount due **for Rent bills**) · `custom_total_amount_due` (amount due **for Utility bills** — `total_payable_amount` can hold a stale carried-over rent figure on utility bills and must not be used for those) · `workflow_state` — confirmed values: `Pending`, `Pending for Checking in ABD`, `Pending in TFD Head for Checking`, `Billed`, `Initially Paid`, `Paid`. `Paid`/`Initially Paid` mean the bill is settled; anything else is either `Pending` or, once past `date_of_payment`, `Overdue`.

**`Lessee Payment`** — `name` · `lessee_id` (Link → Lessee) · `custom_payment_type` / `custom_utilities` (mirrors the billing statement) · `custom_reference_doctype` / `custom_reference_name` (links back to the `Lease Billing Statement` it pays) · `date_of_payment` (actual payment date) · **`custom_actual_payable_amount`** (the amount actually remitted, net of EWT — **use this for the portal's payment amount**) · `custom_total_amount_paid` (gross figure, equal to `total_payable_amount`; left at `0` on some records, so using it made the portal show ₱0.00 — do not use as the primary source) · `custom_proof_of_payment` (Attach field added for the portal flow — holds the uploaded file URL directly) · `workflow_state` — confirmed values: `Draft`, `Pending in TFD Head for Checking`, `Pending in GM`, `Posted and Approved`. Older staff-uploaded slips/SI/2307 on existing records were attached as ordinary Frappe **File** records instead (`attached_to_doctype = "Lessee Payment"`, no field), but the portal's own submissions use `custom_proof_of_payment` — a single field set at creation time, no separate attach step needed.

The `api.py` in A.8 below normalizes all of this server-side into a clean shape (`bill_type`, `utility_type`, `due_date`, `amount_due`, `status`) so the PWA never has to know these real field names — only this file needs to change if the schema changes later.

## A.1 Setup checklist

```
bench get-app lease_management   # if app already exists in a repo, else bench new-app
bench --site <site> install-app lease_management
# add doctypes below via Desk UI (New DocType) or by dropping the JSON into
# lease_management/lease_management/doctype/<doctype_name>/<doctype_name>.json
# and running:
bench --site <site> migrate
bench --site <site> add-to-hosts   # if needed for local dev
```

## A.2 New Roles (fixture: `lease_management/fixtures/role.json`)

```json
[
  { "doctype": "Role", "role_name": "Tenant", "desk_access": 0, "is_custom": 1 },
  { "doctype": "Role", "role_name": "Utility Site Officer", "desk_access": 0, "is_custom": 1 }
]
```

## A.3 Doctype JSON — `Utility Reading`

```json
{
  "doctype": "DocType",
  "name": "Utility Reading",
  "module": "Lease Management System",
  "custom": 0,
  "naming_rule": "Expression (old style)",
  "autoname": "UR-.YYYY.-.#####",
  "track_changes": 1,
  "fields": [
    { "fieldname": "utility_type", "fieldtype": "Select", "label": "Utility Type", "options": "Electricity\nWater\nInternet", "reqd": 1, "in_list_view": 1 },
    { "fieldname": "lessee_id", "fieldtype": "Link", "label": "Lessee", "options": "Lessee", "reqd": 1, "in_list_view": 1 },
    { "fieldname": "property_id", "fieldtype": "Data", "label": "Property", "reqd": 1, "read_only": 1 },
    { "fieldname": "account_number", "fieldtype": "Data", "label": "Account Number", "read_only": 1 },
    { "fieldname": "reading_date", "fieldtype": "Date", "label": "Reading Date", "reqd": 1, "default": "Today", "in_list_view": 1 },
    { "fieldname": "previous_reading", "fieldtype": "Float", "label": "Previous Reading", "read_only": 1 },
    { "fieldname": "reading_value", "fieldtype": "Float", "label": "Reading Value", "reqd": 1, "label": "Current Reading" },
    { "fieldname": "meter_photo", "fieldtype": "Attach Image", "label": "Meter Photo", "reqd": 1 },
    { "fieldname": "submitted_by", "fieldtype": "Link", "label": "Submitted By", "options": "User", "read_only": 1, "default": "__user" },
    { "fieldname": "status", "fieldtype": "Select", "label": "Status", "options": "Draft\nSubmitted\nVerified\nRejected", "default": "Submitted", "in_list_view": 1 },
    { "fieldname": "remarks", "fieldtype": "Small Text", "label": "Remarks" },
    { "fieldname": "verified_by", "fieldtype": "Link", "label": "Verified By", "options": "User", "read_only": 1 },
    { "fieldname": "verified_on", "fieldtype": "Datetime", "label": "Verified On", "read_only": 1 }
  ],
  "permissions": [
    { "role": "System Manager", "read": 1, "write": 1, "create": 1, "delete": 1 },
    { "role": "Utility Site Officer", "read": 1, "write": 1, "create": 1, "if_owner": 1 }
  ]
}
```

`account_number` and `previous_reading` are set server-side in `submit_utility_reading` below (A.8), not via Frappe `fetch_from`, since which `Lessee` account-number field applies depends on `utility_type` (conditional lookup, not a static link-field fetch) — see A.8. Per-Phase-3 scope decision: any `Utility Site Officer` can submit a reading for **any** lessee (no site/property assignment restriction yet); revisit with a `User Permission` scoping mechanism later if needed.

Note: the link field is `lessee_id` (not `lessee`), matching the naming convention already used on `Lease Billing Statement`/`Lessee Payment` — confirmed against the live table after an initial mismatch.

## A.4 Doctype JSON — `Announcement`

```json
{
  "doctype": "DocType",
  "name": "Announcement",
  "module": "Lease Management System",
  "custom": 0,
  "naming_rule": "Expression (old style)",
  "autoname": "ANN-.YYYY.-.#####",
  "fields": [
    { "fieldname": "title", "fieldtype": "Data", "label": "Title", "reqd": 1, "in_list_view": 1 },
    { "fieldname": "message", "fieldtype": "Text Editor", "label": "Message", "reqd": 1 },
    { "fieldname": "audience", "fieldtype": "Select", "label": "Audience", "options": "All Tenants\nAll Officers\nSpecific Property\nSpecific Unit", "reqd": 1, "default": "All Tenants" },
    { "fieldname": "property", "fieldtype": "Link", "label": "Property", "options": "Property", "depends_on": "eval:doc.audience=='Specific Property'" },
    { "fieldname": "unit", "fieldtype": "Link", "label": "Unit", "options": "Unit", "depends_on": "eval:doc.audience=='Specific Unit'" },
    { "fieldname": "publish_date", "fieldtype": "Datetime", "label": "Publish Date", "default": "Now" },
    { "fieldname": "expire_date", "fieldtype": "Datetime", "label": "Expire Date" },
    { "fieldname": "status", "fieldtype": "Select", "label": "Status", "options": "Draft\nPublished", "default": "Draft", "in_list_view": 1 },
    { "fieldname": "is_pushed", "fieldtype": "Check", "label": "Is Pushed", "read_only": 1 },
    { "fieldname": "pushed_on", "fieldtype": "Datetime", "label": "Pushed On", "read_only": 1 }
  ],
  "permissions": [
    { "role": "System Manager", "read": 1, "write": 1, "create": 1, "delete": 1 },
    { "role": "Tenant", "read": 1 },
    { "role": "Utility Site Officer", "read": 1 }
  ]
}
```

## A.5 Doctype JSON — `Push Subscription`

```json
{
  "doctype": "DocType",
  "name": "Push Subscription",
  "module": "Lease Management System",
  "custom": 0,
  "naming_rule": "Random",
  "fields": [
    { "fieldname": "user", "fieldtype": "Link", "label": "User", "options": "User", "reqd": 1, "in_list_view": 1 },
    { "fieldname": "endpoint", "fieldtype": "Long Text", "label": "Endpoint", "reqd": 1 },
    { "fieldname": "keys_p256dh", "fieldtype": "Data", "label": "Keys p256dh", "reqd": 1 },
    { "fieldname": "keys_auth", "fieldtype": "Data", "label": "Keys Auth", "reqd": 1 },
    { "fieldname": "device_label", "fieldtype": "Data", "label": "Device Label" },
    { "fieldname": "enabled", "fieldtype": "Check", "label": "Enabled", "default": "1" },
    { "fieldname": "created_on", "fieldtype": "Datetime", "label": "Created On", "default": "Now", "read_only": 1 }
  ],
  "permissions": [
    { "role": "System Manager", "read": 1, "write": 1, "create": 1, "delete": 1 }
  ]
}
```

Note: no portal role has direct permission — reads/writes go through whitelisted methods (`api.subscribe_push`, `api.unsubscribe_push`) run with `ignore_permissions` after validating `frappe.session.user`, since the middleware service account (API key) is the only intended caller otherwise.

## A.6 `hooks.py` additions

```python
# lease_management/hooks.py

scheduler_events = {
    "daily": [
        "lease_management.tasks.send_due_date_reminders",
        "lease_management.tasks.send_disconnection_notices",
    ]
}

doc_events = {
    "Announcement": {
        "on_update": "lease_management.tasks.on_announcement_update"
    }
}

fixtures = [
    {"doctype": "Role", "filters": [["role_name", "in", ["Tenant", "Utility Site Officer"]]]},
    {"doctype": "Custom Field", "filters": [["dt", "=", "Lessee"], ["fieldname", "=", "custom_portal_user"]]}
]
```

Note: `Lessee Payment`'s initial state is managed by its existing Frappe Workflow (confirmed states include `Draft`, `Pending in TFD Head for Checking`, `Pending in GM`, `Posted and Approved` — see A.0), so there's no `before_insert` hook forcing a status here as originally sketched — `api.py`'s `submit_proof_of_payment` just inserts the doc and lets the Workflow engine apply its own default initial state.

## A.7 `tasks.py` stubs (scheduled jobs + doc events)

```python
# lease_management/tasks.py
import frappe, requests
from frappe.utils import today, add_days

MIDDLEWARE_URL = frappe.conf.get("push_middleware_url")
MIDDLEWARE_SECRET = frappe.conf.get("push_middleware_secret")

def _notify(user, title, body):
    requests.post(f"{MIDDLEWARE_URL}/notify",
        json={"user": user, "title": title, "body": body},
        headers={"X-ERP-Secret": MIDDLEWARE_SECRET}, timeout=5)

def send_due_date_reminders():
    # Requires the custom_portal_user field from A.11. Joins to Lessee since Lease Billing
    # Statement only stores lessee_id, and only that field carries the login identity.
    rows = frappe.db.sql("""
        SELECT lbs.name, lbs.date_of_payment, lbs.custom_payment_type,
               lbs.total_payable_amount, lbs.custom_total_amount_due, l.custom_portal_user
        FROM `tabLease Billing Statement` lbs
        JOIN `tabLessee` l ON l.name = lbs.lessee_id
        WHERE lbs.docstatus != 2
          AND lbs.workflow_state NOT IN ('Paid', 'Initially Paid')
          AND lbs.date_of_payment BETWEEN %(today)s AND %(soon)s
          AND l.custom_portal_user IS NOT NULL
    """, {"today": today(), "soon": add_days(today(), 3)}, as_dict=True)

    for row in rows:
        amount = row.custom_total_amount_due if row.custom_payment_type == "Utility" else row.total_payable_amount
        _notify(row.custom_portal_user, "Payment Due Soon",
                f"Your bill of {amount} is due on {row.date_of_payment}.")

def send_disconnection_notices():
    rows = frappe.db.sql("""
        SELECT lbs.name, lbs.custom_utilities, l.custom_portal_user
        FROM `tabLease Billing Statement` lbs
        JOIN `tabLessee` l ON l.name = lbs.lessee_id
        WHERE lbs.docstatus != 2
          AND lbs.workflow_state NOT IN ('Paid', 'Initially Paid')
          AND lbs.custom_payment_type = 'Utility'
          AND lbs.date_of_payment < %(today)s
          AND l.custom_portal_user IS NOT NULL
    """, {"today": today()}, as_dict=True)

    for row in rows:
        _notify(row.custom_portal_user, "Disconnection Notice",
                f"Your {row.custom_utilities} bill is overdue and at risk of disconnection.")

def on_announcement_update(doc, method):
    if doc.status == "Published" and not doc.is_pushed:
        users = _resolve_audience_users(doc)
        requests.post(f"{MIDDLEWARE_URL}/notify/broadcast",
            json={"users": users, "title": doc.title, "body": doc.message},
            headers={"X-ERP-Secret": MIDDLEWARE_SECRET}, timeout=5)
        doc.db_set("is_pushed", 1)
        doc.db_set("pushed_on", frappe.utils.now())

def _resolve_audience_users(doc):
    # Middleware stays dumb about business rules — ERPNext resolves the audience to
    # concrete user emails before calling /notify/broadcast. Omit "users" entirely
    # (middleware then broadcasts to every enabled subscription) only for true
    # site-wide announcements where that fallback is acceptable.
    # There is no separate Property/Unit doctype — "Specific Property" matches on the
    # plain-text property_id field on Lessee (see A.0); Announcement's audience options
    # should be adjusted in Phase 4 to drop "Specific Unit" to match.
    if doc.audience == "All Tenants":
        return frappe.get_all("Lessee", filters={"custom_portal_user": ["is", "set"]}, pluck="custom_portal_user")
    if doc.audience == "All Officers":
        return frappe.get_all("User", filters={"role_profile_name": "Utility Site Officer"}, pluck="name")  # placeholder, Phase 3
    if doc.audience == "Specific Property":
        return frappe.get_all("Lessee", filters={"property_id": doc.property, "custom_portal_user": ["is", "set"]}, pluck="custom_portal_user")
    return []
```

## A.8 `api.py` — whitelisted methods consumed by the PWA

```python
# lease_management/api.py
import frappe
from frappe.utils import today, getdate, flt

SETTLED_BILL_STATES = {"Paid", "Initially Paid"}
VERIFIED_PAYMENT_STATES = {"Posted and Approved"}


def _get_my_lessee():
    lessee = frappe.db.get_value("Lessee", {"custom_portal_user": frappe.session.user}, "name")
    if not lessee:
        frappe.throw("No Lessee record is linked to your account.", frappe.PermissionError)
    return lessee


@frappe.whitelist()
def get_my_profile():
    lessee = frappe.db.get_value(
        "Lessee", {"custom_portal_user": frappe.session.user}, ["name", "lessee"], as_dict=True
    )
    return {
        "user": frappe.session.user,
        "full_name": frappe.utils.get_fullname(frappe.session.user),
        "roles": frappe.get_roles(frappe.session.user),
        "lessee_id": lessee.name if lessee else None,
        "lessee_name": lessee.lessee if lessee else None,
    }


@frappe.whitelist()
def get_my_announcements():
    # placeholder — should also filter by audience/property matching the caller
    # once the Announcement doctype (Phase 4) is built, and by expire_date >= now
    return frappe.get_all(
        "Announcement",
        filters={"status": "Published"},
        fields=["name", "title", "message", "publish_date"],
        order_by="publish_date desc",
    )


def _normalize_due(row, cutoff):
    bill_type = "Utility" if row.custom_payment_type == "Utility" else "Rent"
    amount_due = row.custom_total_amount_due if bill_type == "Utility" else row.total_payable_amount

    if row.workflow_state in SETTLED_BILL_STATES:
        status = "Paid"
    elif row.date_of_payment and getdate(row.date_of_payment) < cutoff:
        status = "Overdue"
    else:
        status = "Pending"

    return {
        "name": row.name,
        "bill_type": bill_type,
        "utility_type": row.custom_utilities,
        "due_date": row.date_of_payment,
        "amount_due": amount_due or 0,
        "status": status,
    }


@frappe.whitelist()
def get_my_dues():
    lessee = _get_my_lessee()
    cutoff = getdate(today())
    rows = frappe.get_all(
        "Lease Billing Statement",
        filters={"lessee_id": lessee, "docstatus": ["!=", 2]},
        fields=[
            "name", "custom_payment_type", "custom_utilities", "date_of_payment",
            "total_payable_amount", "custom_total_amount_due", "workflow_state",
        ],
        order_by="date_of_payment asc",
    )
    return [_normalize_due(row, cutoff) for row in rows]


@frappe.whitelist()
def get_my_utility_dues(utility_type=None):
    dues = [d for d in get_my_dues() if d["bill_type"] == "Utility"]
    if utility_type:
        dues = [d for d in dues if d["utility_type"] == utility_type]
    return dues


@frappe.whitelist()
def get_my_payment_history():
    lessee = _get_my_lessee()
    rows = frappe.get_all(
        "Lessee Payment",
        filters={"lessee_id": lessee, "docstatus": ["!=", 2]},
        fields=[
            "name", "date_of_payment", "workflow_state", "custom_payment_type",
            "custom_actual_payable_amount", "custom_total_amount_paid", "total_payable_amount",
        ],
        order_by="date_of_payment desc",
    )
    return [
        {
            "name": row.name,
            "payment_date": row.date_of_payment,
            "amount": _payment_amount(row),
            "status": "Verified" if row.workflow_state in VERIFIED_PAYMENT_STATES else "Pending",
        }
        for row in rows
    ]


def _payment_amount(row):
    """`custom_actual_payable_amount` is the amount the lessee actually remits (net of
    EWT); `custom_total_amount_paid` is the gross figure and is left at 0 on some
    records, which surfaced in the portal as ₱0.00. Verified against all 208 live
    Lessee Payment records: custom_actual_payable_amount is populated on every one,
    custom_total_amount_paid is 0 on 5. The fallbacks cover Utility-type payments,
    of which none exist yet — revisit once the first ones are recorded."""
    return (
        flt(row.custom_actual_payable_amount)
        or flt(row.custom_total_amount_paid)
        or flt(row.total_payable_amount)
    )


BILL_DETAIL_FIELDS = [
    "name", "lessee_id", "custom_payment_type", "custom_utilities", "date_of_payment",
    "total_payable_amount", "custom_total_amount_due", "workflow_state", "docstatus", "creation",
]


def _bill_payments(billing_statement, lessee):
    """Every Lessee Payment recorded against one bill. custom_reference_doctype /
    custom_reference_name is the only link back to Lease Billing Statement (A.0);
    lessee_id is redundant here but keeps the query scoped if a reference is ever
    mis-keyed. Same amount/status normalization as get_my_payment_history."""
    rows = frappe.get_all(
        "Lessee Payment",
        filters={
            "lessee_id": lessee,
            "custom_reference_doctype": "Lease Billing Statement",
            "custom_reference_name": billing_statement,
            "docstatus": ["!=", 2],
        },
        fields=[
            "name", "date_of_payment", "workflow_state", "custom_proof_of_payment",
            "custom_actual_payable_amount", "custom_total_amount_paid", "total_payable_amount",
        ],
        order_by="date_of_payment desc, creation desc",
    )
    return [
        {
            "name": r.name,
            "payment_date": r.date_of_payment,
            "amount": _payment_amount(r),
            "status": "Verified" if r.workflow_state in VERIFIED_PAYMENT_STATES else "Pending",
            "workflow_state": r.workflow_state,
            "proof_of_payment": r.custom_proof_of_payment,
        }
        for r in rows
    ]


@frappe.whitelist()
def get_billing_statement(name):
    """Full detail for a single bill — powers the PWA's /dues/:name page. Returns the
    same normalized shape as get_my_dues() (bill_type / utility_type / due_date /
    amount_due / status) plus lessee+property context and the payments recorded
    against it. The internal workflow_state is read (to resolve docstatus/settlement)
    but not returned — it's not meaningful to a tenant.

    Deliberately does NOT return raw total_payable_amount / custom_total_amount_due:
    per A.0, total_payable_amount holds a stale carried-over rent figure on Utility
    bills, and exposing both invites exactly the ₱0.00-class bug _normalize_due exists
    to prevent. Nor a computed balance — _payment_amount is net of EWT while amount_due
    is gross, so subtracting them shows a phantom residual on settled bills. status /
    workflow_state remain the authority on settlement.

    For Rent bills only, also returns a derived breakdown: basic_rent, vat_amount,
    total_rent_vat_inclusive, ewt_amount, net_amount (see rate/derivation notes below,
    right before they're computed). These keys are absent — not zero — on Utility
    bills."""
    lessee = _get_my_lessee()
    bill = frappe.db.get_value("Lease Billing Statement", name, BILL_DETAIL_FIELDS, as_dict=True)
    if not bill or bill.docstatus == 2:
        frappe.throw("Billing statement not found.", frappe.DoesNotExistError)
    if bill.lessee_id != lessee:
        frappe.throw("You may only view your own billing statements.", frappe.PermissionError)

    lessee_fields = ["lessee", "lessee_name", "property_id", "property_name", "contract_amount"]
    account_field = UTILITY_ACCOUNT_FIELD.get(bill.custom_utilities or "")
    if account_field:
        lessee_fields.append(account_field)
    lessee_row = frappe.db.get_value("Lessee", lessee, lessee_fields, as_dict=True) or frappe._dict()

    payments = _bill_payments(bill.name, lessee)

    detail = _normalize_due(bill, getdate(today()))
    detail.update({
        # Not surfaced to the PWA — the internal ERPNext workflow stage isn't
        # meaningful to a tenant; `status` (Pending/Paid/Overdue) is the public signal.
        "created_on": bill.creation,
        "lessee_id": lessee,
        "lessee_name": lessee_row.get("lessee"),
        "contact_name": lessee_row.get("lessee_name"),
        "property_id": lessee_row.get("property_id"),
        "property_name": lessee_row.get("property_name"),
        "account_number": lessee_row.get(account_field) if account_field else None,
        "payments": payments,
        "payments_total": sum(p["amount"] for p in payments),
    })

    # Rent-only breakdown (Basic Rent / VAT / EWT / Net). Derived, not stored: no
    # ERPNext field holds these directly. Basic Rent comes from Lessee.contract_amount;
    # Total Rent (VAT Inclusive) is the same total_payable_amount already used as
    # amount_due for Rent bills. Rates (12% VAT, 5% EWT on rental income) are the
    # standard PH BIR rates — UNVERIFIED against a real live Rent bill; confirm
    # contract_amount == basic rent and total_payable_amount == VAT-inclusive total
    # against actual tenant data before treating this as done. Omitted entirely
    # (absent, not zero) for Utility bills, which have no VAT/EWT concept.
    if detail["bill_type"] == "Rent":
        VAT_RATE = 0.12
        EWT_RATE = 0.05
        basic_rent = flt(lessee_row.get("contract_amount"))
        total_vat_inclusive = flt(bill.total_payable_amount)
        detail.update({
            "basic_rent": basic_rent,
            "vat_amount": flt(total_vat_inclusive - basic_rent, 2),
            "total_rent_vat_inclusive": total_vat_inclusive,
            "ewt_amount": flt(basic_rent * EWT_RATE, 2),
            "net_amount": flt(total_vat_inclusive - (basic_rent * EWT_RATE), 2),
        })

    return detail


@frappe.whitelist()
def submit_proof_of_payment(billing_statement, amount, file_url, payment_date=None):
    """file_url comes from an /api/method/upload_file call the PWA makes first (private
    file, no doctype/docname needed since custom_proof_of_payment holds the URL directly —
    no second attach step required)."""
    lessee = _get_my_lessee()
    bill = frappe.get_doc("Lease Billing Statement", billing_statement)
    if bill.lessee_id != lessee:
        frappe.throw("You may only submit payment for your own billing statements.", frappe.PermissionError)

    doc = frappe.get_doc({
        "doctype": "Lessee Payment",
        "lessee_id": lessee,
        "custom_payment_type": bill.custom_payment_type,
        "custom_utilities": bill.custom_utilities,
        "custom_reference_doctype": "Lease Billing Statement",
        "custom_reference_name": billing_statement,
        "date_of_payment": payment_date or today(),
        "custom_total_amount_paid": amount,
        "custom_proof_of_payment": file_url,
    }).insert(ignore_permissions=True)
    return doc.name


UTILITY_FLAG_FIELD = {
    "Electricity": "custom_with_electricity",
    "Water": "custom_with_water",
    "Internet": "custom_with_internet",
}
UTILITY_ACCOUNT_FIELD = {
    "Electricity": "custom_electricity_account_number",
    "Water": "custom_water_account_number",
    "Internet": "custom_internet_account_number",
}


@frappe.whitelist()
def get_lessees_for_utility_reading(utility_type):
    """Powers the officer's lessee dropdown — only lessees with that utility enabled."""
    flag_field = UTILITY_FLAG_FIELD.get(utility_type)
    if not flag_field:
        frappe.throw("Invalid utility_type")
    return frappe.get_all(
        "Lessee",
        filters={flag_field: 1, "custom_status": "ACTIVE"},
        fields=["name", "lessee", "property_name"],
        order_by="lessee asc",
    )


@frappe.whitelist()
def submit_utility_reading(lessee, utility_type, reading_value, meter_photo):
    # Utility Reading is a new doctype (Phase 3) — see A.3. There is no separate
    # Property/Unit doctype in this system, so it links directly to Lessee (which
    # already carries property_id/property_name and per-utility account numbers).
    account_field = UTILITY_ACCOUNT_FIELD.get(utility_type)
    if not account_field:
        frappe.throw("Invalid utility_type")
    lessee_row = frappe.db.get_value("Lessee", lessee, [account_field, "property_id"], as_dict=True)

    previous_reading = frappe.db.get_value(
        "Utility Reading",
        {"lessee_id": lessee, "utility_type": utility_type},
        "reading_value",
        order_by="reading_date desc, creation desc",
    )

    doc = frappe.get_doc({
        "doctype": "Utility Reading",
        "lessee_id": lessee,
        "property_id": lessee_row.property_id,
        "utility_type": utility_type,
        "account_number": lessee_row.get(account_field),
        "previous_reading": previous_reading or 0,
        "reading_value": reading_value,
        "meter_photo": meter_photo,
        "submitted_by": frappe.session.user,
    }).insert(ignore_permissions=True)
    return doc.name
```

## A.9 User Permission automation

`api.py` above already scopes every query to `lessee_id = <caller's Lessee>`, which is sufficient for the whitelisted-method access pattern the PWA uses. If Desk/report access for Tenant users is ever exposed directly on `Lease Billing Statement`/`Lessee Payment` (rather than only through `api.py`), add a `User Permission` record (`allow: "Lessee"`, `for_value: <lessee.name>`) when `custom_portal_user` is set on a Lessee (see A.11), so Frappe's built-in permission engine restricts list views too.

## A.10 Config keys needed in `site_config.json`

```json
{
  "push_middleware_url": "http://127.0.0.1:4000",
  "push_middleware_secret": "<shared-secret>"
}
```

## A.11 Required schema change — link Tenant logins to their Lessee record

**Status: done.** Added via Customize Form, which auto-prefixed it to `custom_portal_user` (not the plain `portal_user` originally spec'd below — Frappe does this for custom fields added to non-custom doctypes). `LSE-0004` is set up as the test record, linked to `mobile_app@amlgroupofcompanies.com`. All field names above and in `api.py` already reflect `custom_portal_user`.

No field currently connects a Frappe User (portal login) to a `Lessee` record — confirmed by inspecting production data (`owner`/`modified_by` on `Lessee` are all staff emails, no `user`/`custom_portal_user` field exists). Add a Custom Field:

```json
{
  "doctype": "Custom Field",
  "dt": "Lessee",
  "fieldname": "custom_portal_user",
  "label": "Portal User",
  "fieldtype": "Link",
  "options": "User",
  "insert_after": "lessee_name",
  "unique": 1
}
```

Either add via **Setup > Customize Form > Lessee** in the Desk UI, or drop the JSON above into `lease_management/fixtures/custom_field.json` and run `bench --site <site> migrate`. Once added, when creating each tenant's portal User account, set this field on their `Lessee` record to bind them — `_get_my_lessee()` in `api.py` depends on it.
