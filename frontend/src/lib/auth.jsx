import { createContext, useContext, useState, useCallback } from 'react'
import { login as apiLogin, fetchCurrentUser } from './api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const stored = localStorage.getItem('fraudnetzw_user')
    return stored ? JSON.parse(stored) : null
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const login = useCallback(async (email, password) => {
    setLoading(true)
    setError(null)
    try {
      const { access_token } = await apiLogin(email, password)
      localStorage.setItem('fraudnetzw_token', access_token)
      const me = await fetchCurrentUser()
      localStorage.setItem('fraudnetzw_user', JSON.stringify(me))
      setUser(me)
      return me
    } catch (err) {
      const message =
        err.response?.status === 401
          ? 'Incorrect email or password.'
          : 'Could not reach the FraudNetZW API. Check the backend is running.'
      setError(message)
      throw err
    } finally {
      setLoading(false)
    }
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem('fraudnetzw_token')
    localStorage.removeItem('fraudnetzw_user')
    setUser(null)
  }, [])

  const refreshUser = useCallback(async () => {
    const me = await fetchCurrentUser()
    localStorage.setItem('fraudnetzw_user', JSON.stringify(me))
    setUser(me)
    return me
  }, [])

  return (
    <AuthContext.Provider value={{ user, login, logout, refreshUser, loading, error }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
