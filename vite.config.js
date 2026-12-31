
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import { resolve } from 'node:path'

const projectRoot = process.cwd()

export default defineConfig({
  root: resolve(projectRoot, 'public'),
  base: './',
  plugins: [tailwindcss()],

  // Connect frontend requests to the backend server
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
      '/uploads': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
    },
  },

  build: {
    outDir: resolve(projectRoot, 'dist'),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: resolve(projectRoot, 'public/index.html'),
        donorDashboard: resolve(projectRoot, 'public/donor/dashborddoner.html'),
        adminDashboard: resolve(projectRoot, 'public/admin/dashbordadmin.html'),
      },
    },
  },
})
