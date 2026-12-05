import { defineConfig, devices } from '@playwright/test'

// E2E-тесты: открывают собранное приложение в настоящем браузере и проходят сценарии как пользователь.
// Перед запуском нужна сборка: npm run generate (её делает скрипт test:e2e).
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'on-first-retry',
    // Локально можно указать свой Chromium через PW_CHROMIUM_PATH
    launchOptions: process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {},
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: 'npx serve .output/public -s -l 4173',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
  },
})
