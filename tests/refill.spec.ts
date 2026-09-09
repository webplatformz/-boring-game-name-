import { expect, test } from '@playwright/test'
import { DEFAULT_SAVE_STATE, mockSupabase } from './supabaseMock'

test('a new player starts with five packs', async ({ page }) => {
  await mockSupabase(page)
  await page.addInitScript(() => {
    localStorage.setItem('bundeshaus-disclaimer-v1', 'acknowledged')
    localStorage.setItem('bundeshaus-language-v1', 'en')
    localStorage.removeItem('bundeshaus-pack-v1')
  })
  await page.goto('/')

  await expect(page.locator('.packs-badge')).toHaveText(/PACKS\s*5/)
})

test('applies every elapsed offline interval and keeps the next countdown', async ({
  page,
}) => {
  const previousDueAt = Date.now() - 25 * 60 * 1_000
  const mock = await mockSupabase(page, {
    save_state: { ...DEFAULT_SAVE_STATE, packs: 4, refillAt: previousDueAt },
  })
  await page.addInitScript(() => {
    localStorage.setItem('bundeshaus-disclaimer-v1', 'acknowledged')
    localStorage.setItem('bundeshaus-language-v1', 'en')
  })
  await page.goto('/')

  await expect(page.getByText(/NEXT PACK IN 4:\d{2}/)).toBeVisible()
  await expect
    .poll(() => (mock.getRow()?.save_state as { packs?: number })?.packs)
    .toBe(7)
  const saveState = mock.getRow()?.save_state as { packs: number; refillAt: number }
  expect(saveState.refillAt).toBe(previousDueAt + 30 * 60 * 1_000)
})
