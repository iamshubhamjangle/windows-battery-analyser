import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base: './' so the production build in dist/ also works when opened directly.
export default defineConfig({
  plugins: [react()],
  base: './',
})
