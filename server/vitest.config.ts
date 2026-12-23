import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['domain/__tests__/**/*.test.ts'],
    reporters: ['default'],
  },
});
