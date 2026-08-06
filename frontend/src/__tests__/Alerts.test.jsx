import { describe, it, expect, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { BrowserRouter } from 'react-router-dom'
import { AuthProvider } from '../lib/auth'
import Alerts from '../pages/Alerts'

const renderWithProviders = (ui) => {
  return render(
    <BrowserRouter>
      <AuthProvider>{ui}</AuthProvider>
    </BrowserRouter>
  )
}

describe('Alerts page', () => {
  it('renders alerts heading', () => {
    renderWithProviders(<Alerts />)
    expect(screen.getByRole('heading', { name: /fraud alerts/i })).toBeInTheDocument()
  })

  it('shows loading state initially', () => {
    renderWithProviders(<Alerts />)
    expect(screen.getByText(/loading alerts/i)).toBeInTheDocument()
  })
})
