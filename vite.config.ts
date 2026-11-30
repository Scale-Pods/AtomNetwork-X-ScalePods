import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// base: './' keeps the build portable — it can be served from any path on
// Atom's own domain, from Vercel, or opened from a static file server.
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  server: { port: 5180 },
})
