import express, { type Request, type Response, type NextFunction } from 'express'
import cors from 'cors'
import { config } from './config.js'
import {
  deleteSubscriptionByEndpoint,
  getLoggedUserFromCookie,
  listAllEnabledSubscriptions,
  listSubscriptionsForUser,
  listSubscriptionsForUsers,
  upsertSubscription,
} from './frappe.js'
import { sendToSubscriptions } from './push.js'

const app = express()
app.use(express.json())
app.use(cors({ origin: process.env.CORS_ORIGIN ?? true, credentials: true }))

function requireErpSecret(req: Request, res: Response, next: NextFunction) {
  if (req.header('X-ERP-Secret') !== config.inboundSharedSecret) {
    res.status(401).json({ error: 'Unauthorized' })
    return
  }
  next()
}

async function requireLoggedInUser(req: Request, res: Response): Promise<string | null> {
  const user = await getLoggedUserFromCookie(req.header('cookie'))
  if (!user) {
    res.status(401).json({ error: 'Not logged in' })
    return null
  }
  return user
}

app.get('/health', (_req, res) => {
  res.json({ status: 'ok' })
})

// Called by the PWA (tenant/officer session) to register this device for push.
app.post('/subscribe', async (req, res) => {
  const user = await requireLoggedInUser(req, res)
  if (!user) return

  const { endpoint, keys } = req.body ?? {}
  if (!endpoint || !keys?.p256dh || !keys?.auth) {
    res.status(400).json({ error: 'Invalid subscription payload' })
    return
  }

  await upsertSubscription(user, { endpoint, keys })
  res.status(201).json({ status: 'subscribed' })
})

// Called by the PWA to unregister this device.
app.delete('/subscribe', async (req, res) => {
  const user = await requireLoggedInUser(req, res)
  if (!user) return

  const { endpoint } = req.body ?? {}
  if (!endpoint) {
    res.status(400).json({ error: 'Missing endpoint' })
    return
  }

  await deleteSubscriptionByEndpoint(endpoint)
  res.json({ status: 'unsubscribed' })
})

// Called by ERPNext (scheduled job) to notify a single user.
app.post('/notify', requireErpSecret, async (req, res) => {
  const { user, title, body } = req.body ?? {}
  if (!user || !title || !body) {
    res.status(400).json({ error: 'user, title, and body are required' })
    return
  }

  const subs = await listSubscriptionsForUser(user)
  await sendToSubscriptions(subs, { title, body })
  res.json({ status: 'sent', recipients: subs.length })
})

// Called by ERPNext (Announcement publish) to notify a set of users, or everyone if `users` is omitted.
app.post('/notify/broadcast', requireErpSecret, async (req, res) => {
  const { users, title, body } = req.body ?? {}
  if (!title || !body) {
    res.status(400).json({ error: 'title and body are required' })
    return
  }

  const subs = Array.isArray(users) && users.length > 0 ? await listSubscriptionsForUsers(users) : await listAllEnabledSubscriptions()
  await sendToSubscriptions(subs, { title, body })
  res.json({ status: 'sent', recipients: subs.length })
})

app.listen(config.port, config.host, () => {
  console.log(`Push middleware listening on ${config.host}:${config.port}`)
})
