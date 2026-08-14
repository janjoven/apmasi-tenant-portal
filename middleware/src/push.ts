import webpush from 'web-push'
import { config } from './config.js'
import { disableSubscription, type PushSubscriptionDoc } from './frappe.js'

webpush.setVapidDetails(config.vapidSubject, config.vapidPublicKey, config.vapidPrivateKey)

export interface NotificationPayload {
  title: string
  body: string
  icon?: string
}

/** Sends to one subscription; disables it in Frappe if the push service reports it's gone. */
export async function sendToSubscription(sub: PushSubscriptionDoc, payload: NotificationPayload): Promise<void> {
  try {
    await webpush.sendNotification(
      {
        endpoint: sub.endpoint,
        keys: { p256dh: sub.keys_p256dh, auth: sub.keys_auth },
      },
      JSON.stringify({ icon: '/branding/icon.svg', ...payload }),
    )
  } catch (err) {
    const statusCode = (err as { statusCode?: number }).statusCode
    if (statusCode === 404 || statusCode === 410) {
      await disableSubscription(sub.name)
      return
    }
    throw err
  }
}

export async function sendToSubscriptions(subs: PushSubscriptionDoc[], payload: NotificationPayload): Promise<void> {
  await Promise.allSettled(subs.map((sub) => sendToSubscription(sub, payload)))
}
