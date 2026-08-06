import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { BrowserRouter } from 'react-router-dom'
import { AuthProvider } from '../lib/auth'
import ProtectedRoute from '../components/ProtectedRoute'

const renderWithProviders = (ui, { user = null } = {}) => {
  const originalState = { user, loading: false, error: null }
  return render(
    <BrowserRouter>
      <AuthProvider>
        {ui}
      </AuthProvider>
    </BrowserRouter>
  )
}

describe('ProtectedRoute', () => {
  it('redirects to login when not authenticated', () => {
    renderWithProviders(
      <ProtectedRoute>
        <div>Secret</div>
      </ProtectedRoute>,
      { user: null }
    )
    expect(screen.queryByText('Secret')).not.toBeInTheDocument()
  })
})
