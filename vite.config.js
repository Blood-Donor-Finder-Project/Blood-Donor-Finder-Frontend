import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import { resolve } from 'node:path'

const projectRoot = process.cwd()

export default defineConfig({
  root: resolve(projectRoot, 'public'),
  base: './',
  plugins: [tailwindcss()],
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
