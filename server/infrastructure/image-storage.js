import fs from 'node:fs/promises'
import path from 'node:path'
import { Readable } from 'node:stream'
import { del, get, put } from '@vercel/blob'
import { nanoid } from 'nanoid'

const extensionByMimeType = new Map([
  ['image/jpeg', '.jpg'], ['image/png', '.png'], ['image/webp', '.webp'],
  ['image/heic', '.heic'], ['image/heif', '.heif'],
])

const createStoredName = (mimeType) => `${nanoid(18)}${extensionByMimeType.get(mimeType) || '.bin'}`

class LocalImageStorage {
  constructor(root) { this.root = root }

  async store(sessionId, file) {
    const storedName = createStoredName(file.mimetype)
    const directory = path.join(this.root, sessionId)
    await fs.mkdir(directory, { recursive: true })
    await fs.writeFile(path.join(directory, storedName), file.buffer, { flag: 'wx' })
    return storedName
  }

  async remove(sessionId, storedKey) {
    await fs.unlink(path.join(this.root, sessionId, storedKey)).catch(() => undefined)
  }

  async send(response, sessionId, image) {
    response.sendFile(path.join(this.root, sessionId, image.storedKey))
  }
}

class VercelBlobImageStorage {
  constructor(token) { this.token = token }

  async store(sessionId, file) {
    const storedName = createStoredName(file.mimetype)
    const blob = await put(`capture-sessions/${sessionId}/${storedName}`, file.buffer, {
      access: 'private', addRandomSuffix: false, contentType: file.mimetype, token: this.token,
    })
    return blob.url
  }

  async remove(_sessionId, storedKey) {
    await del(storedKey, { token: this.token }).catch(() => undefined)
  }

  async send(response, _sessionId, image) {
    const blob = await get(image.storedKey, { access: 'private', token: this.token })
    if (!blob) {
      response.status(404).json({ error: { code: 'IMAGE_NOT_FOUND', message: 'Image not found.' } })
      return
    }
    Readable.fromWeb(blob.stream).pipe(response)
  }
}

export const createImageStorage = ({ driver, uploadRoot, blobToken }) => (
  driver === 'vercel' ? new VercelBlobImageStorage(blobToken) : new LocalImageStorage(uploadRoot)
)
