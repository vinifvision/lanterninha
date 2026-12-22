// Teste de ponta a ponta: abre o app montado num Chrome de verdade e usa como uma pessoa usaria.
// Rodar: npm run test:e2e (monta o app, sobe um servidor só para o teste e fecha tudo no fim).
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  // ".e2e.ts" para o Vitest (que pega .test e .spec) não tentar rodar estes aqui
  testMatch: '*.e2e.ts',
  timeout: 30_000,
  expect: { timeout: 8_000 },
  // No GitHub, um tropeço de rede da máquina não derruba o PR: tenta mais uma vez
  retries: process.env.CI ? 1 : 0,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    ...devices['Pixel 7'],
    // O Chrome que já está instalado (no seu PC e na máquina do GitHub): não precisa baixar outro
    channel: 'chrome',
    baseURL: 'http://localhost:4173',
    locale: 'pt-BR',
    timezoneId: 'America/Recife',
    // Quando falha, guarda a gravação da tela para dar para ver o que aconteceu
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
