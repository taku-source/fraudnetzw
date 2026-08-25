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

export async function updateUser(userId, payload) {
  const { data } = await api.patch(`/api/auth/users/${userId}`, payload)
  return data
}

export async function deleteUser(userId) {
  await api.delete(`/api/auth/users/${userId}`)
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

export async function importCustomersCsv(formData) {
  const { data } = await api.post('/api/customers/import-csv', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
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

export async function simulateFraud() {
  const { data } = await api.post('/api/transactions/simulate-fraud')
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

// ---- Alerts ----
export async function listAlerts(params = {}) {
  const { data } = await api.get('/api/alerts', { params })
  return data
}

export async function listPendingAlerts() {
  const { data } = await api.get('/api/alerts/pending')
  return data
}

export async function getAlert(id) {
  const { data } = await api.get(`/api/alerts/${id}`)
  return data
}

export async function createAlert(payload) {
  const { data } = await api.post('/api/alerts', payload)
  return data
}

export async function updateAlert(id, payload) {
  const { data } = await api.patch(`/api/alerts/${id}`, payload)
  return data
}

export async function deleteAlert(id) {
  await api.delete(`/api/alerts/${id}`)
}

// ---- Reports ----
export async function getDailyReport(dateStr) {
  const { data } = await api.get('/api/reports/daily', { params: { report_date: dateStr } })
  return data
}

export async function getWeeklyReport(weekStart) {
  const { data } = await api.get('/api/reports/weekly', { params: { week_start: weekStart } })
  return data
}

export async function getMonthlyReport(month) {
  const { data } = await api.get('/api/reports/monthly', { params: { month } })
  return data
}

// ---- ML ----
export async function trainModel(payload) {
  const { data } = await api.post('/api/ml/train', payload)
  return data
}

export async function evaluateModel(modelPath) {
  const { data } = await api.get('/api/ml/evaluate', { params: { model_path: modelPath } })
  return data
}

export async function getModelStatus() {
  const { data } = await api.get('/api/ml/status')
  return data
}
