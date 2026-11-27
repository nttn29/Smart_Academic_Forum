import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'
import { fileURLToPath } from 'node:url'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const workspaceRoot = fileURLToPath(new URL('..', import.meta.url))
  const env = loadEnv(mode, workspaceRoot, '')
  const backendTarget = process.env.DEV_BACKEND_URL || env.DEV_BACKEND_URL || 'http://localhost:8080'
  return {
    plugins: [react(), tailwindcss()],
    server: {
      allowedHosts: ['safcs173.me', 'www.safcs173.me', 'localhost', '127.0.0.1'],
      proxy: {
        '/api': { target: backendTarget, changeOrigin: true },
        '/ws-chat': { target: backendTarget.replace(/^http/, 'ws'), ws: true },
      },
    },
  }
})

