import session from 'express-session'

const keyFor = (sessionId) => `auth:session:${sessionId}`

export class RedisAuthSessionStore extends session.Store {
  constructor(redis) {
    super()
    this.redis = redis
  }

  get(sessionId, callback) {
    this.redis.get(keyFor(sessionId))
      .then((value) => callback(null, value || null))
      .catch(callback)
  }

  set(sessionId, value, callback = () => {}) {
    const ttlSeconds = Math.max(1, Math.ceil((value.cookie?.maxAge || 8 * 60 * 60 * 1000) / 1000))
    this.redis.set(keyFor(sessionId), value, { ex: ttlSeconds })
      .then(() => callback(null))
      .catch(callback)
  }

  destroy(sessionId, callback = () => {}) {
    this.redis.del(keyFor(sessionId)).then(() => callback(null)).catch(callback)
  }

  touch(sessionId, value, callback = () => {}) {
    this.set(sessionId, value, callback)
  }
}
