import axios from 'axios'
import type {
  Baseline,
  Company,
  Intervention,
  SimulationResponse,
  Simulation,
  UploadDoc,
} from './types'

export const API_BASE =
  import.meta.env.VITE_API_URL || 'https://greenledger-92iv.onrender.com'

const api = axios.create({ baseURL: API_BASE, timeout: 60000 })

export const TOKEN_KEY = 'greenledger.token'
export const USER_KEY = 'greenledger.user'
export const COMPANY_KEY = 'greenledger.company'
export const DEMO_KEY = 'greenledger.demo'

export function getStoredToken(): string | null {
  try {
    const raw = window.localStorage.getItem(TOKEN_KEY)
    if (!raw) return null
    // Tolerate tokens written by older builds that JSON-stringified the value.
    return raw.startsWith('"') ? (JSON.parse(raw) as string) : raw
  } catch {
    return null
  }
}

api.interceptors.request.use((config) => {
  const token = getStoredToken()
  if (token) {
    config.headers = config.headers ?? {}
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

/* ------------------------------- Auth --------------------------------- */

export interface AuthCompanyInput {
  name: string
  sector: string
  state: string
  annualProduction: number
  productionUnit?: string
  employees?: number
  revenue?: number
  exportShare?: number
  exportDestination?: string
  powerTariff?: number
}

export interface AuthUser {
  _id: string
  name: string
  email: string
  avatarUrl?: string
  companyId: string
  provider: 'email' | 'google' | string
}

export interface AuthResponse {
  token: string
  user: AuthUser
  company: Company
}

export const registerAccount = (payload: {
  name: string
  email: string
  password: string
  company: AuthCompanyInput
}) => api.post<AuthResponse>('/api/auth/register', payload).then((r) => r.data)

export const loginAccount = (payload: { email: string; password: string }) =>
  api.post<AuthResponse>('/api/auth/login', payload).then((r) => r.data)

export const googleAuth = (payload: {
  credential: string
  company?: AuthCompanyInput
}) =>
  api
    .post<AuthResponse & { code?: string; profile?: unknown }>(
      '/api/auth/google',
      payload,
    )
    .then((r) => r.data)

export const fetchMe = () =>
  api
    .get<{ user: AuthUser; company: Company | null }>('/api/auth/me')
    .then((r) => r.data)

export const fetchAuthConfig = () =>
  api
    .get<{
      googleClientId: string
      sectors: string[]
      states: string[]
    }>('/api/auth/config')
    .then((r) => r.data)


export const getInterventions = (sector: string) =>
  api
    .get<Intervention[]>(`/api/simulate/interventions/${sector}`)
    .then((r) => r.data)

export const getDemoWorkspace = () =>
  api
    .get<{
      company: Company
      baseline: Baseline
      uploads: UploadDoc[]
      simulation: Simulation
    }>('/api/company/demo')
    .then((r) => r.data)

export const createCompany = (payload: Omit<Company, '_id'>) =>
  api.post<Company>('/api/company', payload).then((r) => r.data)

export const updateCompany = (id: string, payload: Partial<Omit<Company, '_id'>>) =>
  api.put<Company>(`/api/company/${id}`, payload).then((r) => r.data)

export const getCompany = (id: string) =>
  api.get<Company>(`/api/company/${id}`).then((r) => r.data)

export const uploadDocument = (
  companyId: string,
  fileType: 'electricity' | 'fuel' | 'production',
  file: File,
) => {
  const fd = new FormData()
  fd.append('companyId', companyId)
  fd.append('fileType', fileType)
  fd.append('file', file)
  return api
    .post<UploadDoc>('/api/upload', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    .then((r) => r.data)
}

export const getUploads = (companyId: string) =>
  api.get<UploadDoc[]>(`/api/upload/${companyId}`).then((r) => r.data)

export const deleteUpload = (id: string) =>
  api.delete<{ ok: boolean }>(`/api/upload/${id}`).then((r) => r.data)

export const updateUpload = (
  id: string,
  extractedData: UploadDoc['extractedData'],
  validation?: UploadDoc['validation'],
) =>
  api
    .put<UploadDoc>(`/api/upload/${id}`, { extractedData, validation })
    .then((r) => r.data)

export const computeBaseline = (companyId: string) =>
  api.post<Baseline>(`/api/emissions/${companyId}`).then((r) => r.data)

export const getBaseline = (companyId: string) =>
  api.get<Baseline>(`/api/emissions/${companyId}`).then((r) => r.data)

export interface SimulatePayload {
  companyId: string
  baselineId: string
  baselineEmissions: number
  budget: number
  paybackCeiling: number
  tariff: number
  tariffEscalation: number
  sector: string
  toggles?: Record<string, boolean>
  persist?: boolean
}

export const simulate = (payload: SimulatePayload) =>
  api.post<SimulationResponse>('/api/simulate', payload).then((r) => r.data)

export const getSimulations = (companyId: string) =>
  api.get<Simulation[]>(`/api/simulate/${companyId}`).then((r) => r.data)

export const pinSimulation = (id: string, label?: string) =>
  api.patch<Simulation>(`/api/simulate/${id}/pin`, { label }).then((r) => r.data)

export const generateReport = (payload: {
  companyId: string
  baselineId: string
  simulationId: string
}) =>
  api
    .post<{ report: { _id: string }; html: string }>('/api/report', payload)
    .then((r) => r.data)

export const reportDownloadUrl = (id: string) =>
  `${API_BASE}/api/report/download/${id}`

export const emailReport = (id: string) =>
  api
    .post<{
      sent: boolean
      to: string
      messageId?: string
      attachment?: 'pdf' | 'html'
      attachmentName?: string
      mode?: 'smtp' | 'preview'
      previewUrl?: string
    }>(`/api/report/${id}/email`)
    .then((r) => r.data)
