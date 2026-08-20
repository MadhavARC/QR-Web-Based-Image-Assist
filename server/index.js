import compression from 'compression'
import crypto from 'node:crypto'
import express from 'express'
import fs from 'node:fs'
import helmet from 'helmet'
import http from 'node:http'
import path from 'node:path'
import rateLimit from 'express-rate-limit'
import { Server as SocketServer } from 'socket.io'
import { config } from './config.js'
import { installAuth } from './auth.js'
import { SessionError, SessionStore } from './session-store.js'
import { createUploadMiddleware, removeUploadedFiles, verifyUploadedImages } from './upload.js'

fs.mkdirSync(config.uploadRoot, { recursive: true })
for (const entry of fs.readdirSync(config.uploadRoot, { withFileTypes: true })) {
  if (entry.isDirectory()) {
    fs.rmSync(path.join(config.uploadRoot, entry.name), { recursive: true, force: true })
  }
}

const app = express()
const server = http.createServer(app)
const io = new SocketServer(server, { serveClient: false })
const sessions = new SessionStore({ ttlMs: config.sessionTtlMs, maxImages: config.maxImages })
const uploadImages = createUploadMiddleware(config)

const expiryCleanup = setInterval(async () => {
  const expiredSessionIds = sessions.takeExpired()
  await Promise.all(
    expiredSessionIds.map((id) => fs.promises.rm(path.join(config.uploadRoot, id), { recursive: true, force: true })),
  )
}, 60 * 1000)
expiryCleanup.unref()

app.disable('x-powered-by')
app.set('trust proxy', 1)
app.use(helmet({
  contentSecurityPolicy: config.isDevelopment ? false : undefined,
  crossOriginResourcePolicy: { policy: 'same-origin' },
}))
app.use(compression())
app.use(express.json({ limit: '32kb' }))
app.use('/api', rateLimit({ windowMs: 10 * 60 * 1000, limit: 300, standardHeaders: 'draft-8', legacyHeaders: false }))
const auth = installAuth(app, config.auth)

const readToken = (request) => request.get('x-session-token') || request.query.token

const authorize = (request, _response, next) => {
  try {
    request.captureToken = readToken(request)
    request.captureSession = sessions.authorize(request.params.sessionId, request.captureToken)
    next()
  } catch (error) {
    next(error)
  }
}

const requireMobile = (request, _response, next) => {
  if (sessions.role(request.captureSession, request.captureToken) !== 'mobile') {
    next(new SessionError('The mobile session token is required for this action.', 403))
    return
  }
  next()
}

const emitSnapshot = (session) => {
  io.to(session.id).emit('session:updated', sessions.snapshot(session))
}

app.get('/api/health', (_request, response) => {
  response.json({ status: 'ok', service: 'remote-image-capture' })
})

app.post('/api/sessions', rateLimit({ windowMs: 10 * 60 * 1000, limit: 30 }), auth.requireUser, (request, response) => {
  const created = sessions.create(request.user.id)
  response.status(201).json({
    ...created,
    mobilePath: `/capture/${created.session.id}?token=${created.uploadToken}`,
    limits: { maxImages: config.maxImages, maxImageBytes: config.maxImageBytes },
  })
})

app.get('/api/sessions/:sessionId', authorize, (request, response) => {
  response.json({ session: sessions.snapshot(request.captureSession) })
})

app.get('/api/files/:sessionId/:imageId', (request, response, next) => {
  try {
    const image = sessions.authorizeImage(request.params.sessionId, request.params.imageId, request.query.key)
    response.set('Cache-Control', 'private, max-age=3600')
    response.type(image.mimeType)
    response.sendFile(path.join(config.uploadRoot, request.params.sessionId, image.storedName))
  } catch (error) {
    next(error)
  }
})

app.post('/api/sessions/:sessionId/connect', authorize, requireMobile, (request, response, next) => {
  try {
    if (sessions.role(request.captureSession, request.captureToken) !== 'mobile') {
      throw new SessionError('Only the mobile capture link can connect this session.', 403)
    }
    const session = sessions.connectMobile(request.captureSession)
    emitSnapshot(request.captureSession)
    response.json({ session })
  } catch (error) {
    next(error)
  }
})

app.post('/api/sessions/:sessionId/images', authorize, requireMobile, (request, response, next) => {
  uploadImages(request, response, async (uploadError) => {
    if (uploadError) {
      next(uploadError)
      return
    }
    try {
      if (!request.files?.length) throw new SessionError('Select at least one image to upload.', 400)
      await verifyUploadedImages(request.files)
      const now = new Date().toISOString()
      const images = request.files.map((file) => {
        const id = path.parse(file.filename).name
        const accessKey = crypto.randomUUID().replaceAll('-', '')
        return {
          id,
          name: file.originalname,
          mimeType: file.mimetype,
          size: file.size,
          url: `/api/files/${request.captureSession.id}/${id}?key=${accessKey}`,
          storedName: file.filename,
          accessKey,
          createdAt: now,
        }
      })
      const session = sessions.addImages(request.captureSession, images)
      emitSnapshot(request.captureSession)
      response.status(201).json({ images, session })
    } catch (error) {
      await removeUploadedFiles(request.files)
      next(error)
    }
  })
})

app.delete('/api/sessions/:sessionId/images/:imageId', authorize, requireMobile, async (request, response, next) => {
  try {
    const removed = sessions.removeImage(request.captureSession, request.params.imageId)
    const absolutePath = path.join(config.uploadRoot, request.captureSession.id, removed.image.storedName)
    await fs.promises.unlink(absolutePath).catch(() => undefined)
    emitSnapshot(request.captureSession)
    response.json({ session: removed.session })
  } catch (error) {
    next(error)
  }
})

app.post('/api/sessions/:sessionId/complete', authorize, requireMobile, (request, response, next) => {
  try {
    const session = sessions.complete(request.captureSession)
    emitSnapshot(request.captureSession)
    response.json({ session })
  } catch (error) {
    next(error)
  }
})

io.use((socket, next) => {
  try {
    const { sessionId, token } = socket.handshake.auth
    socket.captureSession = sessions.authorize(sessionId, token)
    socket.captureRole = sessions.role(socket.captureSession, token)
    next()
  } catch (error) {
    next(error)
  }
})

io.on('connection', (socket) => {
  const session = socket.captureSession
  socket.join(session.id)
  socket.emit('session:updated', sessions.snapshot(session))
})

if (config.isDevelopment) {
  const { createServer: createViteServer } = await import('vite')
  const vite = await createViteServer({
    optimizeDeps: { force: true },
    server: {
      middlewareMode: true,
      allowedHosts: true,
      hmr: { server },
    },
    appType: 'spa',
  })
  app.use(vite.middlewares)
} else {
  app.use(express.static(config.distRoot))
  app.get(/.*/, (_request, response) => response.sendFile(path.join(config.distRoot, 'index.html')))
}

app.use((error, _request, response, _next) => {
  const status = error.status || (error.name === 'MulterError' ? 400 : 500)
  const message = status >= 500 ? 'The server could not process this request.' : error.message
  if (status >= 500) console.error(error)
  response.status(status).json({ error: { message, code: error.code || error.name } })
})

server.listen(config.port, '0.0.0.0', () => {
  console.log(`Remote image capture listening on http://localhost:${config.port}`)
  console.log(config.isDevelopment ? 'Development mode enabled' : 'Production mode enabled')
})
