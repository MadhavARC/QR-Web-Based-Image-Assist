import { Navigate, Route, Routes } from 'react-router-dom'
import DesktopEntryPage from '../features/auth/DesktopEntryPage.jsx'
import MobileCapturePage from '../features/mobile/MobileCapturePage.jsx'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<DesktopEntryPage />} />
      <Route path="/capture/:sessionId" element={<MobileCapturePage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
