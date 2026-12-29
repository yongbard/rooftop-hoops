/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
export default defineConfig({
  root: 'src', base: './', server: { host: true, port: 5177 },
  build: { outDir: '../dist', emptyOutDir: true, chunkSizeWarningLimit: 2000, target: 'es2022' },
  test: { environment: 'node', include: ['**/*.test.ts'], maxWorkers: 8 },
});
