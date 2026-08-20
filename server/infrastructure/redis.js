import { Redis } from '@upstash/redis'

export const createRedisClient = ({ url, token }) => (
  url && token ? new Redis({ url, token }) : null
)
