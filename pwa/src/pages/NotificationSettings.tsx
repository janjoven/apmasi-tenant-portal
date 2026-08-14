import { useEffect, useState } from 'react'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { subscribeToPush, unsubscribeFromPush, getPushSubscriptionStatus } from '../lib/push'

export function NotificationSettings() {
  const [subscribed, setSubscribed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    getPushSubscriptionStatus().then(setSubscribed)
  }, [])

  async function handleToggle() {
    setBusy(true)
    setError(null)
    try {
      if (subscribed) {
        await unsubscribeFromPush()
        setSubscribed(false)
      } else {
        await subscribeToPush()
        setSubscribed(true)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-md space-y-4">
      <h1 className="text-lg font-semibold text-brand-navy">Notification Settings</h1>
      <Card className="space-y-3">
        <p className="text-sm text-gray-600">
          Get push notifications for payment due reminders, disconnection notices, and app-wide announcements.
        </p>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <Button onClick={handleToggle} disabled={busy} variant={subscribed ? 'secondary' : 'primary'}>
          {busy ? 'Please wait…' : subscribed ? 'Disable Notifications' : 'Enable Notifications'}
        </Button>
      </Card>
    </div>
  )
}
