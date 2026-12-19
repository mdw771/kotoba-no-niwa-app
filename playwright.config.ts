import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30000,
  use: {
    baseURL: 'http://127.0.0.1:4173/kotoba-no-niwa/',
    browserName: process.env.PW_WEBKIT ? 'webkit' : 'chromium',
    channel: process.env.PW_CHANNEL,
  },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --strictPort',
    url: 'http://127.0.0.1:4173/kotoba-no-niwa/',
    reuseExistingServer: false,
  },
})
