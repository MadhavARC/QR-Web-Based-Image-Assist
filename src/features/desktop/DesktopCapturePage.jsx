import { useCallback, useEffect, useMemo, useState } from 'react'
import { CheckCircle2, LogOut, Plus, RotateCw } from 'lucide-react'
import AppHeader from '../../components/AppHeader.jsx'
import Button from '../../components/Button.jsx'
import InlineNotice from '../../components/InlineNotice.jsx'
import PageState from '../../components/PageState.jsx'
import { captureApi } from '../../lib/api.js'
import { openSessionPoller } from '../../lib/session-poller.js'
import DesktopGallery from './DesktopGallery.jsx'
import SessionQrCard from './SessionQrCard.jsx'

export default function DesktopCapturePage({ user, onLogout }) {
  const [capture, setCapture] = useState(null)
  const [error, setError] = useState('')
  const [creationKey, setCreationKey] = useState(0)

  useEffect(() => {
    let active = true
    captureApi.createSession()
      .then((data) => active && setCapture(data))
      .catch((requestError) => active && setError(requestError.message))
    return () => { active = false }
  }, [creationKey])

  const captureSessionId = capture?.session.id
  const desktopToken = capture?.desktopToken

  useEffect(() => {
    if (!captureSessionId || !desktopToken) return undefined
    return openSessionPoller({
      sessionId: captureSessionId,
      token: desktopToken,
      onUpdate: (session) => setCapture((current) => current && ({ ...current, session })),
      onError: setError,
    })
  }, [captureSessionId, desktopToken])

  const mobileUrl = useMemo(() => {
    const qrBaseUrl = import.meta.env.VITE_QR_BASE_URL || window.location.origin
    return capture ? `${qrBaseUrl.replace(/\/$/, '')}${capture.mobilePath}` : ''
  }, [capture])

  const newSession = useCallback(() => {
    setCapture(null)
    setError('')
    setCreationKey((key) => key + 1)
  }, [])

  if (error && !capture) {
    return (
      <>
        <AppHeader />
        <PageState title="Could not start a capture session" description={error} />
      </>
    )
  }

  if (!capture) {
    return <PageState loading title="Preparing secure session" description="Creating a private link for your phone." />
  }

  const { session } = capture

  return (
    <div className="desktop-page">
      <AppHeader action={(
        <div className="desktop-actions">
          <span className="user-chip">
            <span>{user.username}</span>
          </span>
          <Button variant="secondary" icon={Plus} onClick={newSession}>New session</Button>
          <Button variant="quiet" icon={LogOut} onClick={onLogout}>Sign out</Button>
        </div>
      )} />

      <main className="desktop-main">
        <section className="desktop-intro">
          <div>
            <span className="eyebrow">Phone-assisted upload</span>
            <h1>Capture images on your phone.<br />Review them here instantly.</h1>
            <p>No app installation or account sign-in is required.</p>
          </div>
          <div className="session-summary">
            <span>Session</span>
            <code>{session.id.toUpperCase()}</code>
          </div>
        </section>

        {error && <InlineNotice tone="error">{error}</InlineNotice>}

        {session.status === 'completed' && (
          <div className="completion-banner">
            <CheckCircle2 size={21} />
            <span><strong>Upload complete.</strong> All {session.images.length} images are available on this screen.</span>
            <Button variant="secondary" icon={RotateCw} onClick={newSession}>Start another</Button>
          </div>
        )}

        <div className="desktop-layout">
          <SessionQrCard mobileUrl={mobileUrl} status={session.status} />
          <DesktopGallery images={session.images} status={session.status} />
        </div>
      </main>
    </div>
  )
}
