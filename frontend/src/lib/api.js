import axios from 'axios'

// Point this at your running FastAPI backend (see fraudnetzw-backend).
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'

export const api = axios.create({
  baseURL: API_BASE_URL,
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('fraudnetzw_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('fraudnetzw_token')
      localStorage.removeItem('fraudnetzw_user')
      if (window.location.pathname !== '/login') {
        window.location.href = '/login'
      }
    }
    return Promise.reject(error)
  }
)

// ---- Auth ----
export async function login(email, password) {
  const form = new URLSearchParams()
  form.append('username', email)
  form.append('password', password)
  const { data } = await api.post('/api/auth/login', form, {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  })
  return data // { access_token, token_type }
}

export async function register(payload) {
  const { data } = await api.post('/api/auth/register', payload)
  return data
}

export async function fetchCurrentUser() {
  const { data } = await api.get('/api/auth/me')
  return data
}

export async function updateCurrentUser(payload) {
  const { data } = await api.patch('/api/auth/me', payload)
  return data
}

export async function updateCurrentPassword(payload) {
  const { data } = await api.patch('/api/auth/me/password', payload)
  return data
}

export async function listUsers() {
  const { data } = await api.get('/api/auth/users')
  return data
}

export async function updateUserStatus(userId, payload) {
  const { data } = await api.patch(`/api/auth/users/${userId}/status`, payload)
  return data
}

// ---- Customers ----
export async function listCustomers() {
  const { data } = await api.get('/api/customers')
  return data
}

export async function createCustomer(payload) {
  const { data } = await api.post('/api/customers', payload)
  return data
}

// ---- Transactions ----
export async function listTransactions(params = {}) {
  const { data } = await api.get('/api/transactions', { params })
  return data
}

export async function getTransaction(id) {
  const { data } = await api.get(`/api/transactions/${id}`)
  return data
}

export async function createTransaction(payload) {
  const { data } = await api.post('/api/transactions', payload)
  return data
}

export async function importTransactionsCsv(formData) {
  const { data } = await api.post('/api/transactions/import-csv', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return data
}

export async function exportTransactionsCsv(params = {}) {
  const response = await api.get('/api/transactions/export', {
    params,
    responseType: 'blob',
  })
  return response.data
}

// ---- Analysis / Graph ----
export async function getGraphSummary(params = {}) {
  const { data } = await api.get('/api/analysis/graph', { params })
  return data
}

export async function getGraphStats(params = {}) {
  const { data } = await api.get('/api/analysis/graph/stats', { params })
  return data
}

export async function getNodeTransactions(nodeId, params = {}) {
  const { data } = await api.get(`/api/analysis/node/${encodeURIComponent(nodeId)}/transactions`, { params })
  return data
}

export async function getNodeCounterparties(nodeId, params = {}) {
  const { data } = await api.get(`/api/analysis/node/${encodeURIComponent(nodeId)}/counterparties`, { params })
  return data
}

// ---- Fraud Rules ----
export async function listRules() {
  const { data } = await api.get('/api/rules')
  return data
}

export async function createRule(payload) {
  const { data } = await api.post('/api/rules', payload)
  return data
}

export async function updateRule(id, payload) {
  const { data } = await api.patch(`/api/rules/${id}`, payload)
  return data
}

export async function disableRule(id) {
  await api.delete(`/api/rules/${id}`)
}
