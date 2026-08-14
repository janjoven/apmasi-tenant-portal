# Production deployment — tenantportal.amlgroupofcompanies.com

Deploys the PWA + push middleware onto the same VPS that already hosts ERPNext
(bench) and other apps behind nginx, at **`https://tenantportal.amlgroupofcompanies.com`**.

Nothing here touches your existing nginx vhosts, bench config, or other apps —
this only adds one new server block and one new systemd service.

## Architecture

One public origin, `tenantportal.amlgroupofcompanies.com`, fronted by nginx and split
by path. Everything is same-origin on purpose — the PWA logs in against ERPNext's
own session cookie (`sid`), and cookies don't cross origins, so the ERPNext API and
the push middleware both have to be reverse-proxied *under this same domain* rather
than called cross-origin. See the comments in `pwa/src/lib/frappeClient.ts` and
`pwa/src/lib/push.ts` for where that assumption is baked into the frontend code.

```
                         tenantportal.amlgroupofcompanies.com (nginx, :443)
                                          |
        +---------------------+----------+----------+---------------------+
        |                     |                     |                     |
     /  (static)           /api/                 /files/                /push/
        |                     |                     |                     |
   pwa/dist/*          egss.amlgroupofcompanies.com  (ERPNext)      Node middleware
   (SPA + PWA          (REST API + file attachments,               (Web Push
    assets)             proxied via its public HTTPS URL)           subscribe/notify)
                                                                     127.0.0.1:4000
```

The middleware binds to `127.0.0.1` only (see `middleware/src/config.ts`) — it is
never reachable directly from the internet, only through the nginx `/push/` proxy.

## 0. Prerequisites

- DNS: an A (and/or AAAA) record for `tenantportal.amlgroupofcompanies.com` pointing at
  this server's public IP. Confirm it's resolving (`dig tenantportal.amlgroupofcompanies.com`)
  before running certbot — it will fail otherwise.
- Node.js 20+ and npm on the server (same runtime already used for your other Node apps).
- nginx already installed and running (per the prompt, it is — serving other apps).
- certbot with the nginx plugin: `sudo apt install certbot python3-certbot-nginx`
  (skip if certbot is already installed for your other vhosts — one install is shared by all).
- ERPNext is at **`https://egss.amlgroupofcompanies.com`** — the nginx config proxies `/api/`
  and `/files/` there over its public HTTPS URL, with `Host: egss.amlgroupofcompanies.com` and
  `proxy_ssl_server_name on` so it reaches the right bench site by SNI regardless of whether
  this box is the same physical server or not. If `tenantportal` and `egss` do turn out to be
  the same server, you can optionally point `proxy_pass` at ERPNext's internal bench address
  instead (typically `http://127.0.0.1:8000` — confirm the exact port with whoever manages the
  `egss` vhost) to skip an extra TLS hop; keep the `Host` header override either way, since
  bench's multi-tenant router selects the site by that header, not by which address you hit.

## 1. Build

On the server, inside a checkout of this repo:

```bash
# PWA
cd pwa
cp .env.example .env.production
# Edit .env.production:
#   VITE_PUSH_MIDDLEWARE_URL=/push
#   VITE_VAPID_PUBLIC_KEY=<the real VAPID public key — see step 2>
#   VITE_ERP_BASE_URL is dev-proxy-only, safe to leave as-is or blank
npm install
npm run build          # outputs pwa/dist/

# Middleware
cd ../middleware
cp .env.example .env
# Fill in .env — see "Environment variables" below
npm install
npm run build          # outputs middleware/dist/
chmod 600 .env
```

`vite build` bakes `VITE_*` values into the bundle at build time, so
`.env.production` (or `.env`) must be in place **before** `npm run build` — unlike
the middleware's `.env`, this one can't be swapped after the fact without rebuilding.

## 2. VAPID keys (push notifications)

Generate once, reuse forever — regenerating invalidates every device's existing
push subscription:

```bash
cd middleware
npm run generate-vapid-keys
```

Put the public key in `pwa/.env.production` (`VITE_VAPID_PUBLIC_KEY`) and both
keys in `middleware/.env` (`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`).

## 3. Environment variables

`middleware/.env` (production values — see `middleware/.env.example` for the full list):

| Var | Production value |
|---|---|
| `HOST` | `127.0.0.1` (default — keep it, don't expose the middleware directly) |
| `PORT` | `4000` (must match the nginx upstream in the vhost config) |
| `FRAPPE_BASE_URL` | `https://egss.amlgroupofcompanies.com` — this is a direct server-to-server call, not through the browser, so no `Host` header trick needed; if ERPNext ends up on the same box, `http://127.0.0.1:8000` (or whatever internal port bench uses) works too and skips a TLS hop |
| `FRAPPE_API_KEY` / `FRAPPE_API_SECRET` | API key for a dedicated Frappe service-account user with read/write on the `Push Subscription` doctype — generate via that user's Settings > API Access in the Desk UI |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` | from step 2 |
| `VAPID_SUBJECT` | `mailto:` + a real admin address (Web Push spec requires this to be dereferenceable if a push provider needs to contact you) |
| `INBOUND_SHARED_SECRET` | a long random string, e.g. `openssl rand -hex 32` — must exactly match the `X-ERP-Secret` header ERPNext's scheduled job / hooks send when calling `/notify` and `/notify/broadcast` |
| `CORS_ORIGIN` | `https://tenantportal.amlgroupofcompanies.com` |

`pwa/.env.production`:

| Var | Production value |
|---|---|
| `VITE_PUSH_MIDDLEWARE_URL` | `/push` (relative — same-origin through the nginx proxy) |
| `VITE_VAPID_PUBLIC_KEY` | from step 2 |
| `VITE_ERP_BASE_URL` | unused in production builds (`frappeClient.ts` always calls relative `/api/...`); only read by the Vite *dev* server proxy |

## 4. Install the systemd service

```bash
sudo useradd --system --no-create-home --shell /usr/sbin/nologin appmasi
sudo chown -R appmasi:appmasi /path/to/repo/middleware

sudo cp deploy/systemd/appmasi-middleware.service /etc/systemd/system/
sudo nano /etc/systemd/system/appmasi-middleware.service   # fill in <MIDDLEWARE_PATH>

sudo systemctl daemon-reload
sudo systemctl enable --now appmasi-middleware
sudo systemctl status appmasi-middleware     # should be "active (running)"
curl http://127.0.0.1:4000/health            # {"status":"ok"}
```

## 5. Install the nginx vhost

```bash
sudo cp deploy/nginx/tenantportal.amlgroupofcompanies.com.conf /etc/nginx/sites-available/
sudo nano /etc/nginx/sites-available/tenantportal.amlgroupofcompanies.com.conf
#   fill in <PWA_DIST_PATH> — the ERPNext proxy targets are already set to egss.amlgroupofcompanies.com
#   (leave the ssl_certificate lines commented out — certbot fills those in next)

sudo ln -s /etc/nginx/sites-available/tenantportal.amlgroupofcompanies.com.conf \
           /etc/nginx/sites-enabled/
sudo nginx -t              # validates syntax without touching your other vhosts
sudo systemctl reload nginx
```

At this point `http://tenantportal.amlgroupofcompanies.com` should serve the app
(no HTTPS yet — that's next).

## 6. HTTPS via Let's Encrypt

```bash
sudo certbot --nginx -d tenantportal.amlgroupofcompanies.com
```

This issues the cert, rewrites the `ssl_certificate`/`ssl_certificate_key` lines
in the vhost file in place, and adds the `http -> https` redirect (the config
already has a manual redirect block too — certbot will merge/replace it cleanly,
it's designed to be idempotent on configs it manages). Certbot's systemd timer
(installed with the package) handles renewal automatically; confirm it exists:

```bash
systemctl list-timers | grep certbot
sudo certbot renew --dry-run
```

## 7. Verify

- [ ] `https://tenantportal.amlgroupofcompanies.com` loads the login screen, padlock is valid
- [ ] `http://tenantportal.amlgroupofcompanies.com` redirects to `https://`
- [ ] Login works (confirms `/api/` proxy + cookie is same-origin and reaching the right bench site)
- [ ] A billing statement's proof-of-payment image loads (confirms `/files/` proxy)
- [ ] Notification Settings > enable push succeeds with no console error (confirms `/push/` proxy
      + `credentials: 'include'` cookie forwarding to the middleware)
- [ ] Chrome on Android shows the custom "Install APPMASI" banner ([InstallPrompt.tsx](../pwa/src/components/InstallPrompt.tsx))
      and installing actually adds a home-screen icon
- [ ] Safari on iPhone shows the "Add to Home Screen" hint, and doing so manually produces a
      standalone, full-screen icon (iOS has no install API — this step can't be automated)
- [ ] DevTools > Application > Manifest shows no errors, and Lighthouse's PWA installability
      check passes

## Redeploying after code changes

```bash
git pull
cd pwa && npm install && npm run build            # .env.production must still exist
cd ../middleware && npm install && npm run build
sudo systemctl restart appmasi-middleware
```

Nginx needs no restart for PWA changes — `pwa/dist/` is served directly from disk.
Devices with the app already installed pick up the new build automatically:
`vite-plugin-pwa`'s `registerType: 'autoUpdate'` (see `pwa/vite.config.ts`) has the
service worker check for updates on load and swap in the new version.
