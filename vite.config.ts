import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
export default defineConfig({
  plugins: [viteSingleFile()],
  base: './',
  build: { target: 'es2022', cssCodeSplit: false, assetsInlineLimit: 4000000 },
  worker: { format: 'iife' },
})
