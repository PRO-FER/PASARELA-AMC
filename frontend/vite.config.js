import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Configuración de Vite para el Frontend
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: '0.0.0.0',
    proxy: {
      '/api': {
        target: 'http://api-gateway:3000',
        changeOrigin: true,
        rewrite: (path) => path
      },
      '/files': {
        target: 'http://api-gateway:3000',
        changeOrigin: true,
        rewrite: (path) => path
      }
    }
  }
})
