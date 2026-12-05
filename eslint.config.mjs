// Линтер: рекомендованные правила Nuxt для Vue и TypeScript
import { createConfigForNuxt } from '@nuxt/eslint-config/flat'

export default createConfigForNuxt({
  features: { stylistic: false },
}).append({
  ignores: ['.output/**', '.nuxt/**', 'playwright-report/**', 'test-results/**'],
})
