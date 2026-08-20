import { Ratelimit } from '@upstash/ratelimit'
import expressRateLimit from 'express-rate-limit'

const identifier = (request) => request.user?.id || request.ip || 'anonymous'

export const createRateLimit = ({ redis, limit, window = '10 m' }) => {
  if (!redis) {
    return expressRateLimit({
      windowMs: 10 * 60 * 1000,
      limit,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
    })
  }

  const limiter = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(limit, window),
    prefix: `rate-limit:${limit}`,
  })

  return async (request, response, next) => {
    try {
      const result = await limiter.limit(identifier(request))
      response.set('RateLimit-Limit', String(result.limit))
      response.set('RateLimit-Remaining', String(result.remaining))
      if (!result.success) {
        response.status(429).json({
          error: { code: 'RATE_LIMITED', message: 'Too many requests. Try again shortly.' },
        })
        return
      }
      next()
    } catch (error) {
      next(error)
    }
  }
}
