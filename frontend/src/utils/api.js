import axios from 'axios'
import toast from 'react-hot-toast'

const api = axios.create({
  baseURL: '/api',
  timeout: 120000,
})

// Response interceptor
api.interceptors.response.use(
  (res) => res,
  (err) => {
    const msg = err.response?.data?.detail || err.message || 'An error occurred'
    toast.error(msg)
    return Promise.reject(err)
  }
)

// ── Dashboard ────────────────────────────────────────────────────────────────
export const fetchDashboard = () => api.get('/dashboard').then(r => r.data)

// ── Documents ────────────────────────────────────────────────────────────────
export const fetchDocuments = (params) => api.get('/documents/', { params }).then(r => r.data)
export const fetchDocument = (id) => api.get(`/documents/${id}`).then(r => r.data)
export const fetchDocumentContent = (id) => api.get(`/documents/${id}/content`).then(r => r.data)
export const deleteDocument = (id) => api.delete(`/documents/${id}`).then(r => r.data)

// ── Upload ───────────────────────────────────────────────────────────────────
export const uploadFiles = (formData, onProgress) =>
  api.post('/upload/', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: (e) => onProgress && onProgress(Math.round((e.loaded * 100) / e.total)),
  }).then(r => r.data)

export const fetchUploadStatus = (id) => api.get(`/upload/status/${id}`).then(r => r.data)

// ── Generation ───────────────────────────────────────────────────────────────
export const generateFromDocument = (data) => api.post('/generate/from-document', data).then(r => r.data)
export const generateFromText = (data) => api.post('/generate/from-text', data).then(r => r.data)

// ── Questions ────────────────────────────────────────────────────────────────
export const fetchQuestions = (params) => api.get('/questions/', { params }).then(r => r.data)
export const fetchQuestion = (id) => api.get(`/questions/${id}`).then(r => r.data)
export const deleteQuestion = (id) => api.delete(`/questions/${id}`).then(r => r.data)
export const updateQuestion = (id, data) => api.patch(`/questions/${id}`, data).then(r => r.data)

// ── Quiz ─────────────────────────────────────────────────────────────────────
export const createQuiz = (data) => api.post('/quiz/create', data).then(r => r.data)
export const submitQuiz = (sessionId, data) => api.post(`/quiz/${sessionId}/submit`, data).then(r => r.data)
export const fetchQuizResult = (sessionId) => api.get(`/quiz/${sessionId}/result`).then(r => r.data)
export const fetchQuizSessions = () => api.get('/quiz/').then(r => r.data)

// ── Export ───────────────────────────────────────────────────────────────────
export const exportQuestionsPdf = (params) =>
  api.get('/export/questions/pdf', { params, responseType: 'blob' })
export const exportQuestionsCsv = (params) =>
  api.get('/export/questions/csv', { params, responseType: 'blob' })
export const exportQuizPdf = (sessionId) =>
  api.get(`/export/quiz/${sessionId}/pdf`, { responseType: 'blob' })

export default api
