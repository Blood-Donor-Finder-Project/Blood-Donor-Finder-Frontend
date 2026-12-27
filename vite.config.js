import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import { resolve } from 'node:path'

export default defineConfig({
  root: resolve(process.cwd(), 'public'),
  plugins: [tailwindcss()],
  build: {
    rollupOptions: {
      input: {
        main: resolve(process.cwd(), 'public/index.html'),
        donorDashboard: resolve(process.cwd(), 'public/donor/dashborddoner.html'),
      },
    },
  },
}
