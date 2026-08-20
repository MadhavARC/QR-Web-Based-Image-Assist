import { io } from 'socket.io-client'

export const openSessionSocket = ({ sessionId, token, onUpdate, onError }) => {
  const socket = io({ auth: { sessionId, token }, transports: ['websocket', 'polling'] })
  socket.on('session:updated', onUpdate)
  socket.on('connect_error', (error) => onError?.(error.message))
  return () => socket.disconnect()
}
