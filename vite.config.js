import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  publicDir: false,
  server: {
    host: true,
    allowedHosts: true,
  },
  build: {
    outDir: 'public',
    sourcemap: true,
  },
})
