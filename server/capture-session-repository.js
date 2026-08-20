import crypto from 'node:crypto'
import { nanoid } from 'nanoid'

export class SessionError extends Error {
  constructor(message, status = 400, code = 'CAPTURE_SESSION_ERROR') {
    super(message)
    this.name = 'SessionError'
    this.status = status
    this.code = code
  }
}

const publicImage = ({ storedKey: _storedKey, accessKey: _accessKey, ...image }) => image

const snapshot = (session) => ({
  id: session.id,
  status: session.status,
  createdAt: session.createdAt,
  expiresAt: session.expiresAt,
  connectedAt: session.connectedAt,
  completedAt: session.completedAt,
  images: session.images.map(publicImage),
  limits: session.limits,
})

const equalToken = (received = '', expected = '') => {
  const left = Buffer.from(received)
  const right = Buffer.from(expected)
  return left.length === right.length && crypto.timingSafeEqual(left, right)
}

const authorize = (session, token) => {
  if (!session) throw new SessionError('Capture session not found.', 404, 'SESSION_NOT_FOUND')
  if (Date.parse(session.expiresAt) <= Date.now()) {
    throw new SessionError('This capture session has expired.', 410, 'SESSION_EXPIRED')
  }
  const role = equalToken(token, session.desktopToken)
    ? 'desktop'
    : equalToken(token, session.uploadToken) ? 'mobile' : null
  if (!role) throw new SessionError('Invalid session token.', 401, 'INVALID_SESSION_TOKEN')
  return role
}

const requireMobile = (session, token) => {
  if (authorize(session, token) !== 'mobile') {
    throw new SessionError('The mobile session token is required for this action.', 403, 'MOBILE_TOKEN_REQUIRED')
  }
}

const createRecord = ({ ownerId, ttlMs, maxImages }) => {
  const now = Date.now()
  return {
    id: nanoid(12),
    ownerId,
    desktopToken: nanoid(43),
    uploadToken: nanoid(43),
    status: 'waiting',
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + ttlMs).toISOString(),
    connectedAt: null,
    completedAt: null,
    images: [],
    limits: { maxImages },
  }
}

const mutate = {
  connect(session, token) {
    requireMobile(session, token)
    if (session.status !== 'completed') {
      session.connectedAt ||= new Date().toISOString()
      session.status = 'connected'
    }
    return snapshot(session)
  },
  addImages(session, token, images, maxImages) {
    requireMobile(session, token)
    if (session.status === 'completed') throw new SessionError('This capture session is already complete.', 409)
    if (session.images.length + images.length > maxImages) {
      throw new SessionError(`A session can contain up to ${maxImages} images.`, 409, 'IMAGE_LIMIT_REACHED')
    }
    session.images.push(...images)
    return snapshot(session)
  },
  removeImage(session, token, imageId) {
    requireMobile(session, token)
    if (session.status === 'completed') throw new SessionError('Completed sessions cannot be changed.', 409)
    const image = session.images.find((item) => item.id === imageId)
    if (!image) throw new SessionError('Image not found.', 404, 'IMAGE_NOT_FOUND')
    session.images = session.images.filter((item) => item.id !== imageId)
    return { image, session: snapshot(session) }
  },
  complete(session, token) {
    requireMobile(session, token)
    if (session.images.length === 0) throw new SessionError('Add at least one image before finishing.', 409)
    session.status = 'completed'
    session.completedAt ||= new Date().toISOString()
    return snapshot(session)
  },
}

class BaseCaptureSessionRepository {
  constructor({ ttlMs, maxImages }) {
    this.ttlMs = ttlMs
    this.maxImages = maxImages
  }

  creationResponse(record) {
    return { session: snapshot(record), desktopToken: record.desktopToken, uploadToken: record.uploadToken }
  }

  readResponse(record, token) {
    return { session: snapshot(record), role: authorize(record, token) }
  }

  imageResponse(record, imageId, accessKey) {
    if (!record) throw new SessionError('Image not found.', 404, 'IMAGE_NOT_FOUND')
    if (Date.parse(record.expiresAt) <= Date.now()) throw new SessionError('This image link has expired.', 410)
    const image = record.images.find((item) => item.id === imageId)
    if (!image || !equalToken(accessKey, image.accessKey)) {
      throw new SessionError('Image not found.', 404, 'IMAGE_NOT_FOUND')
    }
    return image
  }
}

export class MemoryCaptureSessionRepository extends BaseCaptureSessionRepository {
  constructor(options) {
    super(options)
    this.records = new Map()
  }

  async create(ownerId) {
    const record = createRecord({ ownerId, ttlMs: this.ttlMs, maxImages: this.maxImages })
    this.records.set(record.id, record)
    return this.creationResponse(record)
  }

  async read(id, token) { return this.readResponse(this.records.get(id), token) }
  async connect(id, token) { return mutate.connect(this.records.get(id), token) }
  async addImages(id, token, images) { return mutate.addImages(this.records.get(id), token, images, this.maxImages) }
  async removeImage(id, token, imageId) { return mutate.removeImage(this.records.get(id), token, imageId) }
  async complete(id, token) { return mutate.complete(this.records.get(id), token) }
  async authorizeImage(id, imageId, key) { return this.imageResponse(this.records.get(id), imageId, key) }
}

const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds))

export class RedisCaptureSessionRepository extends BaseCaptureSessionRepository {
  constructor(options) {
    super(options)
    this.redis = options.redis
  }

  key(id) { return `capture:session:${id}` }
  lockKey(id) { return `capture:lock:${id}` }

  async load(id) { return this.redis.get(this.key(id)) }

  async save(record) {
    const ttlSeconds = Math.max(1, Math.ceil((Date.parse(record.expiresAt) - Date.now()) / 1000))
    await this.redis.set(this.key(record.id), record, { ex: ttlSeconds })
  }

  async create(ownerId) {
    const record = createRecord({ ownerId, ttlMs: this.ttlMs, maxImages: this.maxImages })
    await this.save(record)
    return this.creationResponse(record)
  }

  async read(id, token) { return this.readResponse(await this.load(id), token) }
  async authorizeImage(id, imageId, key) { return this.imageResponse(await this.load(id), imageId, key) }

  async withLock(id, operation) {
    const lockToken = nanoid(24)
    let acquired = false
    for (let attempt = 0; attempt < 12 && !acquired; attempt += 1) {
      acquired = await this.redis.set(this.lockKey(id), lockToken, { nx: true, px: 5000 }) === 'OK'
      if (!acquired) await wait(50 + attempt * 15)
    }
    if (!acquired) throw new SessionError('The session is busy. Try again.', 409, 'SESSION_BUSY')

    try {
      const record = await this.load(id)
      const result = operation(record)
      await this.save(record)
      return result
    } finally {
      await this.redis.eval(
        "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end",
        [this.lockKey(id)],
        [lockToken],
      ).catch(() => undefined)
    }
  }

  async connect(id, token) { return this.withLock(id, (record) => mutate.connect(record, token)) }
  async addImages(id, token, images) {
    return this.withLock(id, (record) => mutate.addImages(record, token, images, this.maxImages))
  }
  async removeImage(id, token, imageId) {
    return this.withLock(id, (record) => mutate.removeImage(record, token, imageId))
  }
  async complete(id, token) { return this.withLock(id, (record) => mutate.complete(record, token)) }
}

export const createCaptureSessionRepository = ({ redis, ttlMs, maxImages }) => (
  redis
    ? new RedisCaptureSessionRepository({ redis, ttlMs, maxImages })
    : new MemoryCaptureSessionRepository({ ttlMs, maxImages })
)
