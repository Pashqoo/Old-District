import { defineConfig } from 'vite'
export default defineConfig({
  root: 'apps/web',
  optimizeDeps: {
    include: [
      'three',
      'three/addons/loaders/GLTFLoader.js',
      'three/addons/geometries/RoundedBoxGeometry.js',
      'three/addons/utils/BufferGeometryUtils.js',
    ],
  },
  build: { outDir: '../../dist', emptyOutDir: true, chunkSizeWarningLimit: 650 },
  server: { fs: { allow: [process.cwd()] } },
})
