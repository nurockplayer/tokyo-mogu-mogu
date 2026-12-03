import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  testMatch: 's4-4-release.spec.ts',
  workers: 1,
  use: {
    baseURL: process.env.S4_RELEASE_URL,
    viewport: { width: 375, height: 812 },
    locale: 'ja-JP',
    headless: true,
  },
});
