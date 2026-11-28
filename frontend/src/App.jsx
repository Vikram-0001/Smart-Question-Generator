import { Routes, Route, Navigate } from 'react-router-dom'
import OnePageApp from './pages/OnePageApp'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<OnePageApp />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
