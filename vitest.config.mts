import { defineConfig } from 'vitest/config'
import { fileURLToPath } from 'node:url'

export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      // 'server-only' throws outside the React server runtime; tests are server code.
      'server-only': fileURLToPath(new URL('./tests/helpers/empty.ts', import.meta.url)),
    },
  },
  test: {
    include: ['tests/{unit,db,api}/**/*.test.ts'],
    globalSetup: ['tests/setup/global-db.ts'],
    setupFiles: ['tests/setup/per-file.ts'],
    // One local database with one connection: run test files one after another.
    fileParallelism: false,
    environment: 'node',
    testTimeout: 20_000,
    hookTimeout: 60_000,
  },
})
