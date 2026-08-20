import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'
import 'dotenv/config'

const serverDirectory = path.dirname(fileURLToPath(import.meta.url))

const environmentSchema = z.object({
  PORT: z.coerce.number().int().positive().default(5180),
  SESSION_TTL_MINUTES: z.coerce.number().int().min(5).max(1440).default(30),
  MAX_IMAGES_PER_SESSION: z.coerce.number().int().min(1).max(100).default(20),
  MAX_IMAGE_SIZE_MB: z.coerce.number().positive().max(4).default(4),
  STORAGE_DRIVER: z.enum(['local', 'vercel']).optional(),
  GITHUB_CLIENT_ID: z.string().default(''),
  GITHUB_CLIENT_SECRET: z.string().default(''),
  GITHUB_CALLBACK_URL: z.string().default(''),
  SESSION_SECRET: z.string().default(''),
  GITHUB_ALLOWED_USERS: z.string().default(''),
  UPSTASH_REDIS_REST_URL: z.string().default(''),
  UPSTASH_REDIS_REST_TOKEN: z.string().default(''),
  KV_REST_API_URL: z.string().default(''),
  KV_REST_API_TOKEN: z.string().default(''),
  BLOB_READ_WRITE_TOKEN: z.string().default(''),
  VERCEL: z.string().optional(),
})

const environment = environmentSchema.parse(process.env)
const redisUrl = environment.UPSTASH_REDIS_REST_URL || environment.KV_REST_API_URL
const redisToken = environment.UPSTASH_REDIS_REST_TOKEN || environment.KV_REST_API_TOKEN
const storageDriver = environment.STORAGE_DRIVER || (environment.VERCEL ? 'vercel' : 'local')

if (storageDriver === 'vercel' && (!redisUrl || !redisToken || !environment.BLOB_READ_WRITE_TOKEN)) {
  throw new Error('Vercel storage requires Redis REST credentials and BLOB_READ_WRITE_TOKEN.')
}

export const config = Object.freeze({
  port: environment.PORT,
  sessionTtlMs: environment.SESSION_TTL_MINUTES * 60 * 1000,
  maxImages: environment.MAX_IMAGES_PER_SESSION,
  maxImageBytes: environment.MAX_IMAGE_SIZE_MB * 1024 * 1024,
  uploadRoot: path.resolve(serverDirectory, '..', 'uploads'),
  distRoot: path.resolve(serverDirectory, '..', 'public'),
  isDevelopment: process.argv.includes('--dev'),
  isVercel: Boolean(environment.VERCEL),
  storageDriver,
  redis: Object.freeze({ url: redisUrl, token: redisToken }),
  blobToken: environment.BLOB_READ_WRITE_TOKEN,
  auth: Object.freeze({
    clientId: environment.GITHUB_CLIENT_ID,
    clientSecret: environment.GITHUB_CLIENT_SECRET,
    callbackUrl: environment.GITHUB_CALLBACK_URL,
    sessionSecret: environment.SESSION_SECRET,
    allowedUsers: environment.GITHUB_ALLOWED_USERS
      .split(',')
      .map((username) => username.trim().toLowerCase())
      .filter(Boolean),
  }),
})
