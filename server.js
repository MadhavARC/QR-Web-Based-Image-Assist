import path from 'node:path'
import express from 'express'
import { config } from './server/config.js'
import { createApplication } from './server/app.js'
import { createCaptureSessionRepository } from './server/capture-session-repository.js'
import { RedisAuthSessionStore } from './server/infrastructure/auth-session-store.js'
import { createImageStorage } from './server/infrastructure/image-storage.js'
import { createRedisClient } from './server/infrastructure/redis.js'

const redis = createRedisClient(config.redis)
const sessions = createCaptureSessionRepository({ redis, ttlMs: config.sessionTtlMs, maxImages: config.maxImages })
const imageStorage = createImageStorage({
  driver: config.storageDriver,
  uploadRoot: config.uploadRoot,
  blobToken: config.blobToken,
})

let frontend = null
if (config.isDevelopment) {
  const { createServer: createViteServer } = await import('vite')
  const vite = await createViteServer({
    server: { middlewareMode: true, allowedHosts: true },
    appType: 'spa',
  })
  frontend = { middleware: vite.middlewares }
} else if (!config.isVercel) {
  frontend = {
    staticMiddleware: express.static(config.distRoot),
    indexFile: path.join(config.distRoot, 'index.html'),
  }
}

const app = createApplication({
  config,
  redis,
  sessions,
  imageStorage,
  authSessionStore: redis ? new RedisAuthSessionStore(redis) : null,
  frontend,
})

if (!config.isVercel) {
  app.listen(config.port, '0.0.0.0', () => {
    console.log(`Remote image capture listening on http://localhost:${config.port}`)
    console.log(`${config.storageDriver} storage with ${redis ? 'Redis' : 'in-memory'} state`)
  })
}

export default app
