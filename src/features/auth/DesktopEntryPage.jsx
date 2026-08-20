import { useEffect, useState } from 'react'
import PageState from '../../components/PageState.jsx'
import DesktopCapturePage from '../desktop/DesktopCapturePage.jsx'
import LoginPage from './LoginPage.jsx'

export default function DesktopEntryPage() {
  const [auth, setAuth] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    fetch('/api/auth/me')
      .then(async (response) => {
        if (!response.ok) throw new Error('Unable to check the login session.')
        return response.json()
      })
      .then((data) => active && setAuth(data))
      .catch((requestError) => active && setError(requestError.message))
    return () => { active = false }
  }, [])

  const logout = async () => {
    try {
      const response = await fetch('/api/auth/logout', { method: 'POST' })
      if (!response.ok) throw new Error('Unable to sign out.')
      setAuth((current) => ({ ...current, user: null }))
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  if (error) return <PageState title="Authentication unavailable" description={error} />
  if (!auth) return <PageState loading title="Checking your session" description="Confirming your GitHub login." />
  if (!auth.enabled || !auth.user) return <LoginPage authEnabled={auth.enabled} />

  return <DesktopCapturePage user={auth.user} onLogout={logout} />
}
