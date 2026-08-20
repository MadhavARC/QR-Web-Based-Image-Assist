import { useEffect, useState } from 'react'
import { Check, LockKeyhole, UploadCloud } from 'lucide-react'
import { useParams, useSearchParams } from 'react-router-dom'
import AppHeader from '../../components/AppHeader.jsx'
import Button from '../../components/Button.jsx'
import InlineNotice from '../../components/InlineNotice.jsx'
import PageState from '../../components/PageState.jsx'
import { captureApi } from '../../lib/api.js'
import { openSessionPoller } from '../../lib/session-poller.js'
import CompletedState from './CompletedState.jsx'
import ImageSourceActions from './ImageSourceActions.jsx'
import MobileImageList from './MobileImageList.jsx'

export default function MobileCapturePage() {
  const { sessionId } = useParams()
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') || ''
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [finishing, setFinishing] = useState(false)
  const [removingId, setRemovingId] = useState('')
  const [error, setError] = useState('')
  const pollingReady = Boolean(session)

  useEffect(() => {
    let active = true
    captureApi.connectMobile(sessionId, token)
      .then(({ session: connected }) => active && setSession(connected))
      .catch((requestError) => active && setError(requestError.message))
      .finally(() => active && setLoading(false))
    return () => { active = false }
  }, [sessionId, token])

  useEffect(() => {
    if (!pollingReady) return undefined
    return openSessionPoller({
      sessionId,
      token,
      onUpdate: setSession,
      onError: setError,
    })
  }, [sessionId, token, pollingReady])

  const uploadFiles = async (files) => {
    setUploading(true)
    setError('')
    try {
      const data = await captureApi.uploadImages(sessionId, token, files)
      setSession(data.session)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setUploading(false)
    }
  }

  const removeImage = async (imageId) => {
    setRemovingId(imageId)
    setError('')
    try {
      const data = await captureApi.removeImage(sessionId, token, imageId)
      setSession(data.session)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setRemovingId('')
    }
  }

  const finish = async () => {
    setFinishing(true)
    setError('')
    try {
      const data = await captureApi.completeSession(sessionId, token)
      setSession(data.session)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setFinishing(false)
    }
  }

  if (loading) return <PageState loading title="Opening capture session" description="Connecting securely to the desktop." />
  if (!session) return <PageState title="Session unavailable" description={error || 'This capture link is invalid or has expired.'} />
  if (session.status === 'completed') return <CompletedState imageCount={session.images.length} />

  return (
    <div className="mobile-page">
      <AppHeader compact action={<span className="secure-label"><LockKeyhole size={13} /> Secure session</span>} />
      <main className="mobile-main">
        <section className="mobile-intro">
          <span className="eyebrow">Connected to desktop</span>
          <h1>Add images</h1>
          <p>Take photos with your camera or choose existing images. Each image appears on the desktop as soon as it uploads.</p>
        </section>

        {error && <InlineNotice tone="error">{error}</InlineNotice>}

        <section className="capture-card">
          <span className="capture-card__icon"><UploadCloud size={23} /></span>
          <h2>Choose an image source</h2>
          <p>For the clearest result, keep the subject in frame and hold the phone steady.</p>
          <ImageSourceActions uploading={uploading} onFiles={uploadFiles} />
        </section>

        <MobileImageList images={session.images} removingId={removingId} onRemove={removeImage} />
      </main>

      <footer className="mobile-footer">
        <span>{session.images.length} of {session.limits.maxImages} images</span>
        <Button icon={Check} disabled={!session.images.length || uploading || finishing} onClick={finish}>
          {finishing ? 'Finishing' : 'Done'}
        </Button>
      </footer>
    </div>
  )
}
