import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { BrowserRouter } from 'react-router-dom'
import { AuthProvider } from '../lib/auth'
import Reports from '../pages/Reports'

const renderWithProviders = (ui) => {
  return render(
    <BrowserRouter>
      <AuthProvider>{ui}</AuthProvider>
    </BrowserRouter>
  )
}

describe('Reports page', () => {
  it('renders reports heading', () => {
    renderWithProviders(<Reports />)
    expect(screen.getByRole('heading', { name: /reports/i })).toBeInTheDocument()
  })

  it('shows generate button', () => {
    renderWithProviders(<Reports />)
    expect(screen.getByRole('button', { name: /generate/i })).toBeInTheDocument()
  })
})
