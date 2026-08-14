import 'dotenv/config'

function required(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`Missing required env var: ${name}`)
  return value
}

export const config = {
  // Loopback by default — in production this sits behind nginx and should
  // never be reachable directly from outside the box.
  host: process.env.HOST ?? '127.0.0.1',
  port: Number(process.env.PORT ?? 4000),
  frappeBaseUrl: required('FRAPPE_BASE_URL'),
  frappeApiKey: required('FRAPPE_API_KEY'),
  frappeApiSecret: required('FRAPPE_API_SECRET'),
  vapidPublicKey: required('VAPID_PUBLIC_KEY'),
  vapidPrivateKey: required('VAPID_PRIVATE_KEY'),
  vapidSubject: process.env.VAPID_SUBJECT ?? 'mailto:admin@example.com',
  inboundSharedSecret: required('INBOUND_SHARED_SECRET'),
}
