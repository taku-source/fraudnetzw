import { describe, it, expect, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { BrowserRouter } from 'react-router-dom'
import { AuthProvider } from '../lib/auth'
import Login from '../pages/Login'

const renderWithProviders = (ui) => {
  return render(
    <BrowserRouter>
      <AuthProvider>{ui}</AuthProvider>
    </BrowserRouter>
  )
}

describe('Login page', () => {
  it('renders email and password fields', () => {
    renderWithProviders(<Login />)
    expect(screen.getByLabelText(/work email/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument()
  })

  it('shows sign in button', () => {
    renderWithProviders(<Login />)
    expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument()
  })

  it('disables button while loading', async () => {
    renderWithProviders(<Login />)
    const button = screen.getByRole('button', { name: /sign in/i })
    const emailInput = screen.getByLabelText(/work email/i)
    const passwordInput = screen.getByLabelText(/password/i)

    emailInput.value = 'test@fraudnetzw.co.zw'
    passwordInput.value = 'password'
    button.click()
    await waitFor(() => {
      expect(button).toBeDisabled()
    })
  })
})
