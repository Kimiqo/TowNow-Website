import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  if (mode === 'production' && /^https?:\/\//.test(env.VITE_API_URL || '')) {
    if (
      !env.VITE_API_URL.startsWith('https://') ||
      !env.VITE_SOCKET_URL?.startsWith('https://')
    ) {
      throw new Error(
        'Hosted booking requires HTTPS VITE_API_URL and VITE_SOCKET_URL. Configure both for the Render API origin.',
      )
    }
  }
  const target = env.API_PROXY_TARGET || 'http://127.0.0.1:4000'
  return {
    plugins: [react()],
    server: {
      proxy: {
        '/v1': { target, changeOrigin: false },
        '/socket.io': { target, ws: true, changeOrigin: false },
      },
    },
  }
})
