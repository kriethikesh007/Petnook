import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api, getStoredToken, setStoredToken } from '../services/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [token, setToken] = useState(() => getStoredToken())
  const [loading, setLoading] = useState(() => Boolean(getStoredToken()))

  const refreshUser = useCallback(async () => {
    const activeToken = getStoredToken()
    if (!activeToken) {
      setUser(null)
      setToken('')
      setLoading(false)
      return null
    }
    try {
      const res = await api.getMe()
      setUser(res.user || null)
      setToken(activeToken)
      return res.user || null
    } catch {
      setStoredToken('')
      setUser(null)
      setToken('')
      return null
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    const syncAuth = () => {
      const activeToken = getStoredToken()
      if (!activeToken) {
        if (active) {
          setUser(null)
          setToken('')
          setLoading(false)
        }
        return
      }
      api
        .getMe()
        .then((res) => {
          if (!active) return
          setUser(res.user || null)
          setToken(activeToken)
        })
        .catch(() => {
          if (!active) return
          setStoredToken('')
          setUser(null)
          setToken('')
        })
        .finally(() => {
          if (active) setLoading(false)
        })
    }

    if (getStoredToken()) {
      syncAuth()
    }

    // Keep tabs in sync if another tab logs out or switches accounts
    const onStorage = (e) => {
      if (e.key === 'petnook_auth_token') {
        syncAuth()
      }
    }
    window.addEventListener('storage', onStorage)
    return () => {
      active = false
      window.removeEventListener('storage', onStorage)
    }
  }, [])

  const login = useCallback(async (email, password) => {
    const res = await api.login({ email, password })
    const jwt = res?.Token || res?.token
    if (!jwt) {
      throw new Error('Server did not return an authentication token.')
    }
    setStoredToken(jwt)
    setToken(jwt)
    const profileRes = await api.getMe()
    setUser(profileRes.user || null)
    return profileRes.user
  }, [])

  const register = useCallback(async (payload) => {
    return api.register(payload)
  }, [])

  const logout = useCallback(() => {
    setStoredToken('')
    setToken('')
    setUser(null)
  }, [])

  const value = useMemo(
    () => ({
      user,
      token,
      loading,
      isAuthenticated: Boolean(user && token),
      isAdmin: user?.role === 'ADMIN',
      login,
      register,
      logout,
      refreshUser,
      setUser,
    }),
    [user, token, loading, login, register, logout, refreshUser],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
