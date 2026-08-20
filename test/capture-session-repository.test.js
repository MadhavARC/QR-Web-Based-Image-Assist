import assert from 'node:assert/strict'
import test from 'node:test'
import { MemoryCaptureSessionRepository } from '../server/capture-session-repository.js'

const options = { ttlMs: 30 * 60 * 1000, maxImages: 2 }

test('capture lifecycle enforces token roles and hides storage capabilities', async () => {
  const repository = new MemoryCaptureSessionRepository(options)
  const created = await repository.create('operator-1')
  const { id } = created.session

  assert.equal((await repository.read(id, created.desktopToken)).role, 'desktop')
  await assert.rejects(() => repository.connect(id, created.desktopToken), { status: 403 })

  const connected = await repository.connect(id, created.uploadToken)
  assert.equal(connected.status, 'connected')

  const privateImage = {
    id: 'image-1', name: 'capture.jpg', mimeType: 'image/jpeg', size: 100,
    url: '/api/files/example', storedKey: 'private-object-key', accessKey: 'image-secret',
    createdAt: new Date().toISOString(),
  }
  const withImage = await repository.addImages(id, created.uploadToken, [privateImage])
  assert.equal(withImage.images.length, 1)
  assert.equal('storedKey' in withImage.images[0], false)
  assert.equal('accessKey' in withImage.images[0], false)
  assert.equal((await repository.authorizeImage(id, 'image-1', 'image-secret')).storedKey, 'private-object-key')

  const completed = await repository.complete(id, created.uploadToken)
  assert.equal(completed.status, 'completed')
  await assert.rejects(() => repository.removeImage(id, created.uploadToken, 'image-1'), { status: 409 })
})

test('capture repository rejects invalid tokens and image limit overflow', async () => {
  const repository = new MemoryCaptureSessionRepository({ ...options, maxImages: 1 })
  const created = await repository.create('operator-1')
  await assert.rejects(() => repository.read(created.session.id, 'invalid'), { status: 401 })
  const images = [1, 2].map((id) => ({
    id: String(id), name: `${id}.jpg`, mimeType: 'image/jpeg', size: 1,
    url: `/image/${id}`, storedKey: String(id), accessKey: `key-${id}`, createdAt: new Date().toISOString(),
  }))
  await assert.rejects(
    () => repository.addImages(created.session.id, created.uploadToken, images),
    { status: 409, code: 'IMAGE_LIMIT_REACHED' },
  )
})
