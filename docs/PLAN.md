# APPMASI Tenant Portal — PWA + ERPNext Lease Management Integration

## Context

APPMASI needs a mobile-installable Progressive Web App that gives lease tenants self-service visibility into their dues and payment history, lets them submit proof-of-payment, and lets a separate "Utility Site Officer" role submit meter readings with photo proof. The system of record is an existing ERPNext (Frappe) custom app, "Lease Management System" — this PWA holds no business data of its own and is a thin client over ERPNext's API. Some of the required Doctypes already exist (`Lease Billing Statement`, `Lessee Payment`); others (utility meter readings, announcements, push subscriptions) don't exist yet and need to be designed alongside the app. The working directory is currently empty — this is a greenfield build.

Key decisions already made (see clarifying Q&A):
- **Frontend**: React + Vite PWA (installable, offline-shell caching via `vite-plugin-pwa`).
- **Auth**: Frappe native session/cookie login (`/api/method/login`) — tenants and officers are Website (portal) Users with custom Roles.
- **Push notifications**: Web Push (VAPID) sent by a small Node.js middleware service, triggered by ERPNext scheduled jobs / doc events.
- **New Doctypes** (Utility Reading, Announcement, Push Subscription) are designed now, as part of this plan.
- **Hosting**: self-hosted ERPNext (VPS), with the PWA and middleware deployed on the *same* server — simplifies CORS/networking.
- **File uploads**: PWA uploads directly to Frappe's REST File API using the tenant's session cookie, attached straight to the new record.

**Assumptions to confirm with whoever owns the existing ERPNext app before coding starts** (field names below are placeholders based on common ERPNext leasing patterns):
- Exact field names on `Lease Billing Statement` and `Lessee Payment`, and whether they link to a `Lease`/`Lease Contract` doctype and a `Customer`/`Tenant` + `Property`/`Unit` doctype.
- Whether tenant's proof-of-payment upload creates a new `Lessee Payment` record directly (status defaulting to "Pending"/"Unverified") or a distinct submission doctype.
- Whether a Utility Site Officer is scoped to one fixed site/property or many, and how that scope is currently modeled (User Permission vs child table).
- Whether the actual Frappe app source lives in a separate bench-managed repo (likely) — this repo will hold Doctype specs/fixtures for reference, not the live bench app.

## Immediate first steps (on approval)

1. Create `docs/PLAN.md` inside the working directory (`c:\Users\janjo\Documents\tridentcode\appmasi\docs\PLAN.md`) containing this plan, so it lives with the project and is version-controlled going forward.
2. Create `docs/erpnext-server-plan.md` containing **Appendix A** below — a standalone, backend-developer-facing guide (Doctype JSON, hooks, whitelisted API stubs, setup checklist) for building the ERPNext/Frappe side, usable independently of the PWA work.

## Repo Structure

Monorepo, since PWA + middleware are both new code delivered together:

```
/pwa                 React + Vite PWA (tenant + officer UI)
/middleware           Node.js Web Push service
/erpnext_app_spec     Doctype JSON specs, whitelisted-method stubs, hook/scheduler notes
                       (design reference only — actual bench app lives in its own repo on the server)
/docs                 architecture notes, API contracts, env var reference
/deploy               nginx/reverse-proxy config, systemd units
```

## 1. ERPNext / Frappe Side

### New Doctype: `Utility Reading`
`utility_type` (Select: Electricity/Water/Internet) · `unit` (Link → Property/Unit) · `lease` (Link → Lease, optional) · `reading_value` (Float) · `previous_reading` (Float, fetched) · `reading_date` (Date) · `meter_photo` (Attach Image, required) · `submitted_by` (Link → User, default = logged-in) · `status` (Select: Draft/Submitted/Verified/Rejected) · `remarks` (Small Text) · `verified_by` / `verified_on`.

### New Doctype: `Announcement`
`title` · `message` (Text Editor) · `audience` (Select: All Tenants/All Officers/Specific Property/Specific Unit) · `property`/`unit` (Link, conditional) · `publish_date` · `expire_date` · `is_pushed` (Check) · `pushed_on` (Datetime) · `status` (Draft/Published).

### New Doctype: `Push Subscription`
`user` (Link → User, required) · `endpoint` (Long Text) · `keys_p256dh` · `keys_auth` · `device_label` · `enabled` (Check) · `created_on`.
**Decision**: store subscriptions as this Doctype in ERPNext (single source of truth, visible/manageable in the Desk UI) rather than a separate DB in the middleware. Middleware stays stateless and reads/writes this Doctype via a Frappe API key/secret.

### API design
- Prefer **whitelisted custom methods** over raw `/api/resource/<Doctype>?filters=` for tenant-facing reads (e.g. `lease_management.api.get_my_dues`, `get_my_payment_history`, `get_my_utility_dues`) — keeps rent/utility-splitting and overdue logic server-side, and prevents filter tampering.
- File upload via `/api/method/upload_file` with session cookie, linked directly to the new `Lessee Payment` / `Utility Reading` doc.
- Permissions: **User Permissions** binding each portal user to their `Customer`/`Lease` (tenant) or assigned `Unit`/`Property` (officer), plus per-Doctype Role Permission rules. A `before_insert` hook forces new tenant-submitted `Lessee Payment` records to status "Pending".
- Roles: `Tenant` and `Utility Site Officer`, both Website Users (portal-only, no Desk access).

### Triggers
- **Due-date reminders / disconnection notices**: daily Frappe Scheduled Job scans `Lease Billing Statement` for upcoming/overdue `due_date`, calls middleware `POST /notify` (shared-secret header) per affected user.
- **Announcement publish**: on `status` → Published, call middleware `POST /notify/broadcast`, filtered by `audience`.

## 2. Node Middleware

Stateless service holding the VAPID keypair. Endpoints:
- `POST /subscribe`, `DELETE /subscribe` — PWA registers/unregisters a push subscription; middleware resolves identity via the forwarded Frappe session (calls `frappe.auth.get_logged_user`) and writes/reads the `Push Subscription` doctype via a Frappe API key.
- `POST /notify` (single user), `POST /notify/broadcast` (audience-filtered) — called only by ERPNext, authenticated via a shared-secret header (`X-ERP-Secret`).
- `GET /health`.

Config: VAPID public/private keys, Frappe base URL + API key/secret, inbound shared secret.

## 3. React PWA

**Routes**: `/login` · `/` (dashboard: upcoming dues summary) · `/dues/rent` · `/dues/utility` (tabs: Electricity/Water/Internet) · `/dues/:name` (single billing statement, full detail + payments applied) · `/history` (payment transactions) · `/payments/upload` (proof-of-payment, accepts `?bill=<name>` to preselect) · `/officer/readings/upload` (role-gated) · `/announcements` · `/settings/notifications`.

**Role-based nav**: resolved after login from Frappe roles; Tenant sees Dashboard/Rent/Utility/History/Upload/Announcements; Officer sees a reduced nav (Readings Upload, Announcements, Notification Settings). Enforced via a `ProtectedRoute` wrapper reading an auth context.

**Data layer**: React Query for all API calls. Dues/payment/history: `staleTime: 0`, `refetchOnWindowFocus: true` (must always be fresh — never show stale financial data). Announcements: longer `staleTime` is fine.

**Service worker** (`vite-plugin-pwa`): precache app shell only (JS/CSS/icons/manifest, using the provided APPMASI logo assets); `NetworkOnly`/very-short-cache for `/api/*`; `CacheFirst` for static ERPNext file/image attachments (meter photos).

**Push flow**: after login, prompt notification permission → `PushManager.subscribe(VAPID public key)` → POST subscription to middleware `/subscribe`.

### Styling & Branding

- **Tailwind CSS** is the styling framework for the whole PWA (installed via `tailwindcss` + `@tailwindcss/vite` on top of Vite/React). No separate component library required initially — build a small set of shared Tailwind-based primitives (`Button`, `Card`, `Tabs`, `Badge` for due/overdue status, `FileUploadField`) reused across dues, history, upload, and announcement screens.
- **Logo/branding assets**: the user supplied the APPMASI crane-and-buildings mark (icon-only and full "APPMASI Tenant Portal" lockup, on transparent and on-white backgrounds). These are saved into `pwa/public/branding/` and used as:
  - PWA manifest icons (`vite-plugin-pwa` `manifest.icons`, 192x192/512x512/maskable, generated from the icon-only mark) and favicon.
  - Login screen and app header: full lockup (icon + "APPMASI Tenant Portal" wordmark).
  - Collapsed/mobile nav and splash/loading screen: icon-only mark.
  - Push notification icon/badge (`icon`/`badge` options in the Notification API) using the icon-only mark.
- Define the crane-orange / water-blue palette from the logo as Tailwind theme colors (`tailwind.config` `extend.colors`, e.g. `brand.orange`, `brand.blue`, `brand.navy`) so buttons, tabs, and status badges stay on-brand rather than using default Tailwind colors.

## 4. Verification Plan

- Spin up a local `bench` with the custom app; seed one Tenant portal user, one Utility Site Officer, and sample `Lease`, `Lease Billing Statement`, `Lessee Payment` records.
- Run PWA (`vite dev`) against the bench site (proxy `/api` in dev to avoid CORS).
- Run middleware locally with dummy VAPID keys; trigger `/notify` via curl with the shared secret and confirm the push lands (Chrome DevTools → Application → Push).
- Test file upload (proof of payment, meter photo) against the local bench's file storage.
- Manual QA pass covering both roles (Tenant and Utility Site Officer) end-to-end before touching production.

## 5. Phased Delivery

1. **Phase 1** — Frappe roles/permissions + session-cookie auth in the PWA + read-only Rent/Utility dues + payment history views.
2. **Phase 2** — Proof-of-payment upload flow (`Lessee Payment` creation + file attach).
3. **Phase 3** — `Utility Reading` doctype + Officer upload-reading flow.
4. **Phase 4** — `Announcement` doctype + in-app announcements page.
5. **Phase 5** — `Push Subscription` doctype + Node middleware + due-reminder/disconnection scheduled jobs + announcement broadcast + PWA notification opt-in UI.

Each phase should be reviewed/approved before starting the next, rather than building everything at once.

### Critical files (first phase)
- `pwa/src/lib/frappeClient.ts` — central API/auth client (session login, whitelisted-method calls)
- `pwa/vite.config.ts` — `vite-plugin-pwa` manifest + service worker config
- `pwa/tailwind.config.ts` — brand color theme extracted from the logo
- `pwa/public/branding/` — logo assets (icon-only + full lockup) supplied by the user, used for manifest icons/favicon/header/push icon
- `erpnext_app_spec/doctypes/utility_reading.json`, `push_subscription.json`, `announcement.json`
- `erpnext_app_spec/hooks_notes.md` — scheduled job + Announcement-publish trigger design
- `middleware/src/server.ts` — `/notify`, `/notify/broadcast`, `/subscribe` endpoints (Phase 5)


---

## Appendix A: ERPNext Server-Side Implementation Guide

Moved to its own standalone document so it can be handed to a backend developer independently: see [`docs/erpnext-server-plan.md`](./erpnext-server-plan.md) for Doctype JSON, role fixtures, `hooks.py`/`tasks.py`, whitelisted `api.py` methods, and the setup checklist.
