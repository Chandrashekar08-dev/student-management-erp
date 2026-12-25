import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import api from '../api/client'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('erp_user')
      return saved ? JSON.parse(saved) : null
    } catch {
      return null
    }
  })
  const [loading, setLoading] = useState(true)

  const refreshProfile = useCallback(async () => {
    const token = localStorage.getItem('erp_access_token')
    if (!token) {
      setUser(null)
      setLoading(false)
      return
    }
    try {
      const { data } = await api.get('/auth/me/')
      setUser(data)
      localStorage.setItem('erp_user', JSON.stringify(data))
    } catch {
      localStorage.removeItem('erp_access_token')
      localStorage.removeItem('erp_refresh_token')
      localStorage.removeItem('erp_user')
      setUser(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refreshProfile()
  }, [refreshProfile])

  const login = async (username, password) => {
    const { data } = await api.post('/auth/login/', { username, password })
    localStorage.setItem('erp_access_token', data.access)
    localStorage.setItem('erp_refresh_token', data.refresh)
    const meRes = await api.get('/auth/me/')
    setUser(meRes.data)
    localStorage.setItem('erp_user', JSON.stringify(meRes.data))
    return meRes.data
  }

  const logout = () => {
    localStorage.removeItem('erp_access_token')
    localStorage.removeItem('erp_refresh_token')
    localStorage.removeItem('erp_user')
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
