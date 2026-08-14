import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { callMethod, login as apiLogin, logout as apiLogout } from '../lib/frappeClient'

export type Role = 'Tenant' | 'Utility Site Officer'

interface Profile {
  user: string
  full_name: string
  roles: Role[]
  lessee_id: string | null
  lessee_name: string | null
}

interface AuthContextValue {
  profile: Profile | null
  loading: boolean
  login: (usr: string, pwd: string) => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

async function fetchProfile(): Promise<Profile | null> {
  try {
    return await callMethod<Profile>('lease_management.api.get_my_profile')
  } catch {
    return null
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchProfile()
      .then(setProfile)
      .finally(() => setLoading(false))
  }, [])

  const login = useCallback(async (usr: string, pwd: string) => {
    await apiLogin(usr, pwd)
    const next = await fetchProfile()
    setProfile(next)
  }, [])

  const logout = useCallback(async () => {
    await apiLogout()
    setProfile(null)
  }, [])

  return <AuthContext.Provider value={{ profile, loading, login, logout }}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
