// Always call relative paths. In dev, Vite's server.proxy (see vite.config.ts,
// which reads VITE_ERP_BASE_URL) forwards /api to the real ERPNext site so the
// browser sees same-origin requests — calling VITE_ERP_BASE_URL directly from
// here would be cross-origin and break cookie-based session auth. In production
// the PWA is served from the same domain as ERPNext behind a reverse proxy, so
// relative paths work there too without any env var.

export class FrappeApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(path, {
    ...options,
    credentials: 'include',
    headers: {
      Accept: 'application/json',
      ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...options.headers,
    },
  })

  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new FrappeApiError(body.message ?? res.statusText, res.status)
  }

  return res.json() as Promise<T>
}

export async function login(usr: string, pwd: string) {
  return request<{ message: string; full_name?: string }>('/api/method/login', {
    method: 'POST',
    body: JSON.stringify({ usr, pwd }),
  })
}

export async function logout() {
  return request('/api/method/logout', { method: 'POST' })
}

export async function getLoggedUser() {
  return request<{ message: string }>('/api/method/frappe.auth.get_logged_user')
}

export async function callMethod<T>(method: string, params: Record<string, unknown> = {}) {
  const query = new URLSearchParams(params as Record<string, string>).toString()
  const suffix = query ? `?${query}` : ''
  return request<{ message: T }>(`/api/method/${method}${suffix}`).then((r) => r.message)
}

export async function postMethod<T>(method: string, payload: Record<string, unknown>) {
  return request<{ message: T }>(`/api/method/${method}`, {
    method: 'POST',
    body: JSON.stringify(payload),
  }).then((r) => r.message)
}

export async function uploadFile(file: File, doctype?: string, docname?: string, fieldname?: string) {
  const form = new FormData()
  form.append('file', file)
  if (doctype) form.append('doctype', doctype)
  if (docname) form.append('docname', docname)
  if (fieldname) form.append('fieldname', fieldname)
  form.append('is_private', '0')

  return request<{ message: { file_url: string; name: string } }>('/api/method/upload_file', {
    method: 'POST',
    body: form,
  }).then((r) => r.message)
}
