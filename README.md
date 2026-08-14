# APPMASI Tenant Portal

PWA lease tenant portal backed by an ERPNext (Frappe) custom app, "Lease Management System". See [`docs/PLAN.md`](docs/PLAN.md) for the full project plan and [`docs/erpnext-server-plan.md`](docs/erpnext-server-plan.md) for the ERPNext/Frappe backend implementation guide.

## Structure

```
/pwa          React + Vite + Tailwind CSS PWA (tenant + Utility Site Officer UI)
/middleware   Node.js Web Push (VAPID) service, triggered by ERPNext
/docs         Project plan and ERPNext server-side implementation guide
/deploy       nginx vhost, systemd unit, and step-by-step production deploy guide
```

## Getting started

### PWA
```
cd pwa
cp .env.example .env   # point VITE_ERP_BASE_URL at your bench site
npm install
npm run dev
```

### Middleware
```
cd middleware
cp .env.example .env   # fill in Frappe API key/secret, VAPID keys, shared secret
npm run generate-vapid-keys   # if you don't have a VAPID keypair yet
npm install
npm run dev
```

### ERPNext backend
Follow [`docs/erpnext-server-plan.md`](docs/erpnext-server-plan.md) — Doctype JSON for `Utility Reading`, `Announcement`, `Push Subscription`, role fixtures, `hooks.py`/`tasks.py`, and whitelisted `api.py` methods.

Branding assets in `pwa/public/branding/` are placeholders — see that folder's README for what to replace before shipping.

## Production deployment

See [`deploy/README.md`](deploy/README.md) for the full HTTPS deployment guide — nginx vhost,
systemd service for the middleware, and the certbot setup for `tenantportal.amlgroupofcompanies.com`.
