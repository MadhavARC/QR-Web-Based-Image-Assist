import assert from 'node:assert/strict'
import test from 'node:test'
import request from 'supertest'
import { createApplication } from '../server/app.js'
import { MemoryCaptureSessionRepository } from '../server/capture-session-repository.js'

const config = {
  isDevelopment: false,
  storageDriver: 'local',
  maxImageBytes: 4 * 1024 * 1024,
  maxImages: 20,
  auth: { clientId: '', clientSecret: '', callbackUrl: '', sessionSecret: 'test-secret', allowedUsers: [] },
}

const sessions = new MemoryCaptureSessionRepository({ ttlMs: 30 * 60 * 1000, maxImages: 20 })
const imageStorage = {
  send() {},
  async store(_sessionId, file) { return `stored-${file.originalname}` },
  async remove() {},
}
const app = createApplication({ config, redis: null, sessions, imageStorage, authSessionStore: null, frontend: null })

test('health endpoint reports active adapters', async () => {
  const response = await request(app).get('/api/health').expect(200)
  assert.deepEqual(response.body, {
    status: 'ok', service: 'remote-image-capture', state: 'memory', images: 'local-disk',
  })
})

test('session creation fails closed when GitHub OAuth is not configured', async () => {
  const response = await request(app).post('/api/sessions').expect(503)
  assert.equal(response.body.error.code, 'GITHUB_AUTH_NOT_CONFIGURED')
})

test('mobile token can connect, upload a validated image, and complete', async () => {
  const created = await sessions.create('operator-1')
  const route = `/api/sessions/${created.session.id}`
  await request(app)
    .post(`${route}/connect`)
    .set('x-session-token', created.uploadToken)
    .expect(200)

  const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82])
  const upload = await request(app)
    .post(`${route}/images`)
    .set('x-session-token', created.uploadToken)
    .attach('images', pngSignature, { filename: 'capture.png', contentType: 'image/png' })
    .expect(201)
  assert.equal(upload.body.session.images.length, 1)

  const completed = await request(app)
    .post(`${route}/complete`)
    .set('x-session-token', created.uploadToken)
    .expect(200)
  assert.equal(completed.body.session.status, 'completed')
})
