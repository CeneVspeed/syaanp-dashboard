import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The dashboard stores its data in the browser per *origin* (scheme + host + port).
// Always serve it from exactly http://localhost:5173 so the saved data is found again.
// strictPort makes startup fail loudly instead of silently moving to another port,
// and 'localhost' keeps the server reachable only from this computer.
const LOCAL = { host: 'localhost', port: 5173, strictPort: true } as const

export default defineConfig({
  plugins: [react()],
  server: LOCAL,
  preview: LOCAL,
})
