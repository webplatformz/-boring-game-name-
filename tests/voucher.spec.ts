import { expect, test, type Page } from '@playwright/test'
import { generateVoucherCode } from '../src/game/vouchers'
import { DEFAULT_SAVE_STATE, mockSupabase, type SupabaseMock } from './supabaseMock'

async function openHome(page: Page, save: Record<string, unknown>): Promise<SupabaseMock> {
  const mock = await mockSupabase(page, { save_state: { ...DEFAULT_SAVE_STATE, ...save } })
  await page.addInitScript(() => {
    localStorage.setItem('bundeshaus-disclaimer-v1', 'acknowledged')
    localStorage.setItem('bundeshaus-language-v1', 'en')
  })
  await page.goto('/')
  await expect(page.locator('.packs-badge')).toBeVisible()
  return mock
}

async function redeem(page: Page, code: string) {
  await page.getByLabel('Redeem a voucher code').click()
  await page.getByPlaceholder('ENTER CODE').fill(code)
  await page.getByRole('button', { name: 'REDEEM', exact: true }).click()
}

test('a refill voucher grants its encoded pack amount and can only be redeemed once', async ({ page }) => {
  const code = await generateVoucherCode({ type: 'refill', rarity: null, amount: 3 })
  const mock = await openHome(page, { packs: 1, owned: {}, cardsRevealed: 0, packsOpened: 0, refillAt: null })

  await redeem(page, code)
  await expect(page.getByText('PACKS REFILLED TO 4!')).toBeVisible()

  expect((mock.getRow()?.save_state as { packs: number }).packs).toBe(4)

  // The dialog stays open after a refill success, so submit the same code again.
  await page.getByPlaceholder('ENTER CODE').fill(code)
  await page.getByRole('button', { name: 'REDEEM', exact: true }).click()
  await expect(page.getByText('THIS VOUCHER HAS ALREADY BEEN USED.')).toBeVisible()
  expect((mock.getRow()?.save_state as { packs: number }).packs).toBe(4)
})

test('a timer voucher fills the automatic balance directly to ten', async ({
  page,
}) => {
  const code = await generateVoucherCode({
    type: 'timer',
    rarity: null,
    amount: null,
  })
  const mock = await openHome(page, {
    packs: 3,
    owned: {},
    cardsRevealed: 0,
    packsOpened: 0,
    refillAt: Date.now() + 60_000,
  })

  await expect(page.getByText(/NEXT PACK IN/)).toBeVisible()
  await redeem(page, code)
  await expect(
    page.getByText('REFILL TIMER SKIPPED — YOUR PACKS ARE TOPPED UP!'),
  ).toBeVisible()

  const stored = mock.getRow()?.save_state as { packs: number; refillAt: number | null }
  expect(stored.packs).toBe(10)
  expect(stored.refillAt).toBeNull()
})

test('a rarity voucher opens a 5-card pack of a single non-mythic rarity, and can only be redeemed once', async ({ page }) => {
  const code = await generateVoucherCode({ type: 'rarity', rarity: 'legend', amount: null })
  const mock = await openHome(page, { packs: 2, owned: {}, cardsRevealed: 0, packsOpened: 0, refillAt: null })

  await redeem(page, code)
  await expect(page.getByText('SPECIAL LEGENDARY VOUCHER PACK')).toBeVisible({ timeout: 3_000 })
  await expect(page.getByText('CARD 1 / 5')).toBeVisible({ timeout: 3_000 })

  // Voucher packs don't consume the regular pack count.
  expect((mock.getRow()?.save_state as { packs: number }).packs).toBe(2)

  await page.getByRole('button', { name: 'SKIP ALL →' }).click()
  await expect.poll(() => (mock.getRow()?.save_state as { packsOpened: number }).packsOpened).toBe(1)
  expect(mock.getRow()?.save_state).toMatchObject({ packsOpened: 1, regularPacksOpened: 0 })
  await redeem(page, code)
  await expect(page.getByText('THIS VOUCHER HAS ALREADY BEEN USED.')).toBeVisible()
})

test('an invalid code is rejected without touching packs', async ({ page }) => {
  const mock = await openHome(page, { packs: 3, owned: {}, cardsRevealed: 0, packsOpened: 0, refillAt: null })

  await redeem(page, 'NOT-A-REAL-CODE')
  await expect(page.getByText("THAT CODE ISN’T VALID.")).toBeVisible()

  expect((mock.getRow()?.save_state as { packs: number }).packs).toBe(3)
})
