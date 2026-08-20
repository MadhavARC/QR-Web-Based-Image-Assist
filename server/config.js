import path from 'node:path'
import { fileURLToPath } from 'node:url'
import 'dotenv/config'

const serverDirectory = path.dirname(fileURLToPath(import.meta.url))

export const config = Object.freeze({
  port: Number(process.env.PORT || 5180),
  sessionTtlMs: Number(process.env.SESSION_TTL_MINUTES || 30) * 60 * 1000,
  maxImages: Number(process.env.MAX_IMAGES_PER_SESSION || 20),
  maxImageBytes: Number(process.env.MAX_IMAGE_SIZE_MB || 15) * 1024 * 1024,
  uploadRoot: path.resolve(serverDirectory, '..', 'uploads'),
  distRoot: path.resolve(serverDirectory, '..', 'dist'),
  isDevelopment: process.argv.includes('--dev'),
  auth: Object.freeze({
    clientId: process.env.GITHUB_CLIENT_ID || '',
    clientSecret: process.env.GITHUB_CLIENT_SECRET || '',
    callbackUrl: process.env.GITHUB_CALLBACK_URL || '',
    sessionSecret: process.env.SESSION_SECRET || '',
    allowedUsers: (process.env.GITHUB_ALLOWED_USERS || '')
      .split(',')
      .map((username) => username.trim().toLowerCase())
      .filter(Boolean),
  }),
})
