import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// In dev, /api and /uploads go to the FastAPI backend on :8000.
// In production the backend serves the built frontend itself (PLAN.md).
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    proxy: {
      '/api': 'http://localhost:8000',
      '/uploads': 'http://localhost:8000',
    },
  },
})
