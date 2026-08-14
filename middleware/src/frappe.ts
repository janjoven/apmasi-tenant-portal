import { config } from './config.js'

const DOCTYPE = 'Push Subscription'

export interface PushSubscriptionDoc {
  name: string
  user: string
  endpoint: string
  keys_p256dh: string
  keys_auth: string
}

async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${config.frappeBaseUrl}${path}`, {
    ...options,
    headers: {
      Authorization: `token ${config.frappeApiKey}:${config.frappeApiSecret}`,
      'Content-Type': 'application/json',
      ...options.headers,
    },
  })
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(`Frappe API error ${res.status}: ${text}`)
  }
  return res.json() as Promise<T>
}

/** Resolves the calling tenant/officer's identity by forwarding their Frappe session cookie. */
export async function getLoggedUserFromCookie(cookieHeader: string | undefined): Promise<string | null> {
  if (!cookieHeader) return null
  const res = await fetch(`${config.frappeBaseUrl}/api/method/frappe.auth.get_logged_user`, {
    headers: { Cookie: cookieHeader },
  })
  if (!res.ok) return null
  const data = (await res.json()) as { message: string }
  return data.message === 'Guest' ? null : data.message
}

export async function findSubscription(user: string, endpoint: string): Promise<PushSubscriptionDoc | null> {
  const filters = encodeURIComponent(JSON.stringify([['user', '=', user], ['endpoint', '=', endpoint]]))
  const data = await apiRequest<{ data: { name: string }[] }>(
    `/api/resource/${encodeURIComponent(DOCTYPE)}?filters=${filters}&fields=["name"]`,
  )
  if (data.data.length === 0) return null
  return apiRequest<{ data: PushSubscriptionDoc }>(`/api/resource/${encodeURIComponent(DOCTYPE)}/${data.data[0].name}`).then(
    (r) => r.data,
  )
}

export async function upsertSubscription(
  user: string,
  sub: { endpoint: string; keys: { p256dh: string; auth: string } },
): Promise<void> {
  const existing = await findSubscription(user, sub.endpoint)
  if (existing) return

  await apiRequest(`/api/resource/${encodeURIComponent(DOCTYPE)}`, {
    method: 'POST',
    body: JSON.stringify({
      user,
      endpoint: sub.endpoint,
      keys_p256dh: sub.keys.p256dh,
      keys_auth: sub.keys.auth,
      enabled: 1,
    }),
  })
}

export async function deleteSubscriptionByEndpoint(endpoint: string): Promise<void> {
  const filters = encodeURIComponent(JSON.stringify([['endpoint', '=', endpoint]]))
  const data = await apiRequest<{ data: { name: string }[] }>(
    `/api/resource/${encodeURIComponent(DOCTYPE)}?filters=${filters}&fields=["name"]`,
  )
  await Promise.all(
    data.data.map((row) =>
      apiRequest(`/api/resource/${encodeURIComponent(DOCTYPE)}/${row.name}`, { method: 'DELETE' }),
    ),
  )
}

export async function listSubscriptionsForUser(user: string): Promise<PushSubscriptionDoc[]> {
  const filters = encodeURIComponent(JSON.stringify([['user', '=', user], ['enabled', '=', 1]]))
  const fields = encodeURIComponent(JSON.stringify(['name', 'user', 'endpoint', 'keys_p256dh', 'keys_auth']))
  const data = await apiRequest<{ data: PushSubscriptionDoc[] }>(
    `/api/resource/${encodeURIComponent(DOCTYPE)}?filters=${filters}&fields=${fields}&limit_page_length=0`,
  )
  return data.data
}

export async function listSubscriptionsForUsers(users: string[]): Promise<PushSubscriptionDoc[]> {
  const filters = encodeURIComponent(JSON.stringify([['user', 'in', users], ['enabled', '=', 1]]))
  const fields = encodeURIComponent(JSON.stringify(['name', 'user', 'endpoint', 'keys_p256dh', 'keys_auth']))
  const data = await apiRequest<{ data: PushSubscriptionDoc[] }>(
    `/api/resource/${encodeURIComponent(DOCTYPE)}?filters=${filters}&fields=${fields}&limit_page_length=0`,
  )
  return data.data
}

export async function listAllEnabledSubscriptions(): Promise<PushSubscriptionDoc[]> {
  const filters = encodeURIComponent(JSON.stringify([['enabled', '=', 1]]))
  const fields = encodeURIComponent(JSON.stringify(['name', 'user', 'endpoint', 'keys_p256dh', 'keys_auth']))
  const data = await apiRequest<{ data: PushSubscriptionDoc[] }>(
    `/api/resource/${encodeURIComponent(DOCTYPE)}?filters=${filters}&fields=${fields}&limit_page_length=0`,
  )
  return data.data
}

export async function disableSubscription(name: string): Promise<void> {
  await apiRequest(`/api/resource/${encodeURIComponent(DOCTYPE)}/${name}`, {
    method: 'PUT',
    body: JSON.stringify({ enabled: 0 }),
  })
}
