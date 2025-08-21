import { test, expect } from '@playwright/test'

test('chat opens and sends message', async () => {
  const browser = await chromium.launch()
  const page = await browser.newPage()
  
  await page.goto('/chat')
  await page.fill('input', 'hello e2e')
  await page.click('text=Send')
  await expect(page.locator('div').filter({ hasText: 'hello e2e' })).toHaveCount(1)
  
  await browser.close()
})
