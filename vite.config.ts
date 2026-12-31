import { defineConfig } from 'vite'
export default defineConfig({
  root: 'apps/web',
  build: { outDir: '../../dist', emptyOutDir: true, chunkSizeWarningLimit: 650 },
  server: { fs: { allow: [process.cwd()] } },
})
