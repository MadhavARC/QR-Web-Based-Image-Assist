import { captureApi } from './api.js'

const ACTIVE_INTERVAL_MS = 1500
const BACKGROUND_INTERVAL_MS = 5000

export const openSessionPoller = ({ sessionId, token, onUpdate, onError }) => {
  let closed = false
  let timer

  const poll = async () => {
    try {
      const { session } = await captureApi.getSession(sessionId, token)
      if (!closed) onUpdate(session)
      if (session.status === 'completed') return
    } catch (error) {
      if (!closed) onError?.(error.message)
    }
    if (!closed) {
      timer = window.setTimeout(poll, document.hidden ? BACKGROUND_INTERVAL_MS : ACTIVE_INTERVAL_MS)
    }
  }

  timer = window.setTimeout(poll, ACTIVE_INTERVAL_MS)
  return () => {
    closed = true
    window.clearTimeout(timer)
  }
}
