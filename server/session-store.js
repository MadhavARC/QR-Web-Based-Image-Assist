import { nanoid } from 'nanoid'

export class SessionError extends Error {
  constructor(message, status = 400) {
    super(message)
    this.name = 'SessionError'
    this.status = status
  }
}

const publicImage = ({ storedName: _storedName, accessKey: _accessKey, ...image }) => image

const publicSnapshot = (session) => ({
  id: session.id,
  status: session.status,
  createdAt: session.createdAt,
  expiresAt: session.expiresAt,
  connectedAt: session.connectedAt,
  completedAt: session.completedAt,
  images: session.images.map(publicImage),
  limits: session.limits,
})

export class SessionStore {
  constructor({ ttlMs, maxImages }) {
    this.ttlMs = ttlMs
    this.maxImages = maxImages
    this.sessions = new Map()
  }

  create(ownerId) {
    const now = Date.now()
    const session = {
      id: nanoid(12),
      ownerId,
      desktopToken: nanoid(32),
      uploadToken: nanoid(32),
      status: 'waiting',
      createdAt: new Date(now).toISOString(),
      expiresAt: new Date(now + this.ttlMs).toISOString(),
      connectedAt: null,
      completedAt: null,
      images: [],
      limits: { maxImages: this.maxImages },
    }
    this.sessions.set(session.id, session)
    return {
      session: publicSnapshot(session),
      desktopToken: session.desktopToken,
      uploadToken: session.uploadToken,
    }
  }

  authorize(id, token) {
    const session = this.sessions.get(id)
    if (!session) throw new SessionError('Capture session not found.', 404)
    if (Date.parse(session.expiresAt) <= Date.now()) {
      session.status = 'expired'
      throw new SessionError('This capture session has expired.', 410)
    }
    if (token !== session.desktopToken && token !== session.uploadToken) {
      throw new SessionError('Invalid session token.', 401)
    }
    return session
  }

  authorizeImage(sessionId, imageId, accessKey) {
    const session = this.sessions.get(sessionId)
    if (!session) throw new SessionError('Image not found.', 404)
    if (Date.parse(session.expiresAt) <= Date.now()) {
      throw new SessionError('This image link has expired.', 410)
    }
    const image = session.images.find((item) => item.id === imageId)
    if (!image || image.accessKey !== accessKey) throw new SessionError('Image not found.', 404)
    return image
  }

  role(session, token) {
    return token === session.desktopToken ? 'desktop' : 'mobile'
  }

  connectMobile(session) {
    if (session.status === 'completed') return publicSnapshot(session)
    if (!session.connectedAt) session.connectedAt = new Date().toISOString()
    session.status = 'connected'
    return publicSnapshot(session)
  }

  addImages(session, images) {
    if (session.status === 'completed') {
      throw new SessionError('This capture session is already complete.', 409)
    }
    if (session.images.length + images.length > this.maxImages) {
      throw new SessionError(`A session can contain up to ${this.maxImages} images.`, 409)
    }
    session.images.push(...images)
    return publicSnapshot(session)
  }

  removeImage(session, imageId) {
    if (session.status === 'completed') {
      throw new SessionError('Completed sessions cannot be changed.', 409)
    }
    const image = session.images.find((item) => item.id === imageId)
    if (!image) throw new SessionError('Image not found.', 404)
    session.images = session.images.filter((item) => item.id !== imageId)
    return { image, session: publicSnapshot(session) }
  }

  complete(session) {
    if (session.images.length === 0) {
      throw new SessionError('Add at least one image before finishing.', 409)
    }
    session.status = 'completed'
    session.completedAt = new Date().toISOString()
    return publicSnapshot(session)
  }

  snapshot(session) {
    return publicSnapshot(session)
  }

  takeExpired(now = Date.now()) {
    const expiredIds = []
    for (const [id, session] of this.sessions) {
      if (Date.parse(session.expiresAt) <= now) {
        this.sessions.delete(id)
        expiredIds.push(id)
      }
    }
    return expiredIds
  }
}
