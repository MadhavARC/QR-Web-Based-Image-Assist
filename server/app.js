import compression from 'compression'
import crypto from 'node:crypto'
import express from 'express'
import helmet from 'helmet'
import multer from 'multer'
import { nanoid } from 'nanoid'
import { installAuth } from './auth.js'
import { SessionError } from './capture-session-repository.js'
import { createUploadMiddleware, verifyUploadedImages } from './upload.js'
import { createRateLimit } from './infrastructure/rate-limit.js'

const readToken = (request) => request.get('x-session-token') || request.query.token || ''

export const createApplication = ({ config, redis, sessions, imageStorage, authSessionStore, frontend }) => {
  const app = express()
  const uploadImages = createUploadMiddleware(config)

  app.disable('x-powered-by')
  app.set('trust proxy', 1)
  app.use(helmet({
    contentSecurityPolicy: config.isDevelopment ? false : undefined,
    crossOriginResourcePolicy: { policy: 'same-origin' },
    referrerPolicy: { policy: 'no-referrer' },
  }))
  app.use(compression())
  app.use(express.json({ limit: '32kb' }))
  app.use('/api', createRateLimit({ redis, limit: 300 }))

  const auth = installAuth(app, config.auth, authSessionStore)

  const authorize = async (request, _response, next) => {
    try {
      request.captureToken = readToken(request)
      request.capture = await sessions.read(request.params.sessionId, request.captureToken)
      next()
    } catch (error) {
      next(error)
    }
  }

  const requireMobile = (request, _response, next) => {
    if (request.capture.role !== 'mobile') {
      next(new SessionError('The mobile session token is required for this action.', 403, 'MOBILE_TOKEN_REQUIRED'))
      return
    }
    next()
  }

  app.get('/api/health', (_request, response) => {
    response.json({
      status: 'ok',
      service: 'remote-image-capture',
      state: redis ? 'redis' : 'memory',
      images: config.storageDriver === 'vercel' ? 'private-blob' : 'local-disk',
    })
  })

  app.post('/api/sessions', createRateLimit({ redis, limit: 30 }), auth.requireUser, async (request, response, next) => {
    try {
      const created = await sessions.create(request.user.id)
      response.status(201).json({
        ...created,
        mobilePath: `/capture/${created.session.id}?token=${created.uploadToken}`,
        limits: { maxImages: config.maxImages, maxImageBytes: config.maxImageBytes },
      })
    } catch (error) {
      next(error)
    }
  })

  app.get('/api/sessions/:sessionId', authorize, (request, response) => {
    response.json({ session: request.capture.session })
  })

  app.get('/api/files/:sessionId/:imageId', async (request, response, next) => {
    try {
      const image = await sessions.authorizeImage(request.params.sessionId, request.params.imageId, request.query.key || '')
      response.set('Cache-Control', 'private, max-age=3600')
      response.type(image.mimeType)
      await imageStorage.send(response, request.params.sessionId, image)
    } catch (error) {
      next(error)
    }
  })

  app.post('/api/sessions/:sessionId/connect', authorize, requireMobile, async (request, response, next) => {
    try {
      const session = await sessions.connect(request.params.sessionId, request.captureToken)
      response.json({ session })
    } catch (error) {
      next(error)
    }
  })

  app.post('/api/sessions/:sessionId/images', authorize, requireMobile, (request, response, next) => {
    uploadImages(request, response, async (uploadError) => {
      if (uploadError) return next(uploadError)
      const stored = []
      try {
        if (!request.files?.length) throw new SessionError('Select at least one image to upload.', 400)
        await verifyUploadedImages(request.files)
        const now = new Date().toISOString()
        for (const file of request.files) {
          const id = nanoid(18)
          const storedKey = await imageStorage.store(request.params.sessionId, file)
          stored.push({ storedKey })
          const accessKey = crypto.randomBytes(32).toString('base64url')
          stored.at(-1).image = {
            id,
            name: file.originalname,
            mimeType: file.mimetype,
            size: file.size,
            url: `/api/files/${request.params.sessionId}/${id}?key=${accessKey}`,
            storedKey,
            accessKey,
            createdAt: now,
          }
        }
        const images = stored.map((item) => item.image)
        const session = await sessions.addImages(request.params.sessionId, request.captureToken, images)
        response.status(201).json({ images: session.images.slice(-images.length), session })
      } catch (error) {
        await Promise.all(stored.map(({ storedKey }) => imageStorage.remove(request.params.sessionId, storedKey)))
        next(error)
      }
      return undefined
    })
  })

  app.delete('/api/sessions/:sessionId/images/:imageId', authorize, requireMobile, async (request, response, next) => {
    try {
      const removed = await sessions.removeImage(request.params.sessionId, request.captureToken, request.params.imageId)
      await imageStorage.remove(request.params.sessionId, removed.image.storedKey)
      response.json({ session: removed.session })
    } catch (error) {
      next(error)
    }
  })

  app.post('/api/sessions/:sessionId/complete', authorize, requireMobile, async (request, response, next) => {
    try {
      response.json({ session: await sessions.complete(request.params.sessionId, request.captureToken) })
    } catch (error) {
      next(error)
    }
  })

  if (frontend?.middleware) app.use(frontend.middleware)
  if (frontend?.staticMiddleware) app.use(frontend.staticMiddleware)
  if (frontend?.indexFile) app.get(/.*/, (_request, response) => response.sendFile(frontend.indexFile))

  app.use((error, request, response, _next) => {
    const status = error.status || (error instanceof multer.MulterError ? 400 : 500)
    const requestId = request.get('x-vercel-id') || crypto.randomUUID()
    const message = status >= 500 ? 'The server could not process this request.' : error.message
    if (status >= 500) console.error(JSON.stringify({ level: 'error', requestId, name: error.name, message: error.message }))
    response.status(status).json({ error: { message, code: error.code || error.name, requestId } })
  })

  return app
}
