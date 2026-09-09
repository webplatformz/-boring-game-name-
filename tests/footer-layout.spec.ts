import { expect, test, type Locator, type Page } from '@playwright/test'
import { mockSupabase, type SupabaseMock } from './supabaseMock'

const OWNED_MEMBER_ID = 4053

async function openSeededApp(page: Page): Promise<SupabaseMock> {
  const mock = await mockSupabase(page)
  await page.addInitScript((memberId) => {
    localStorage.setItem('bundeshaus-disclaimer-v1', 'acknowledged')
    localStorage.setItem('bundeshaus-language-v1', 'en')
    localStorage.setItem('bundeshaus-updates-read-v1', '2026-08-28-updates')
    localStorage.setItem(
      'bundeshaus-pack-v1',
      JSON.stringify({ packs: 10, owned: { [memberId]: 1 }, cardsRevealed: 1, packsOpened: 1, refillAt: null }),
    )
  }, OWNED_MEMBER_ID)
  await page.goto('/')
  return mock
}

async function expectBeforeFooter(page: Page, content: Locator) {
  const footer = page.getByRole('contentinfo', { name: 'Legal and data information' })
  await expect(content).toBeVisible()
  await expect(footer).toBeVisible()
  // Screen and in-screen rise animations temporarily use transforms that can
  // make adjacent boxes visually cross while the new page is entering.
  await page.waitForTimeout(400)

  const [contentBox, footerBox] = await Promise.all([content.boundingBox(), footer.boundingBox()])
  expect(contentBox).not.toBeNull()
  expect(footerBox).not.toBeNull()
  expect((contentBox?.y ?? 0) + (contentBox?.height ?? 0)).toBeLessThanOrEqual((footerBox?.y ?? 0) + 1)
}

test('keeps the footer on tab screens and hides app chrome during a duel', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 667 })
  const mock = await openSeededApp(page)

  await expectBeforeFooter(page, page.locator('.tabbed-screen').first())

  await page.getByRole('button', { name: 'CARDS', exact: true }).click()
  await expectBeforeFooter(page, page.locator('.collection-screen'))

  await page.getByRole('button', { name: 'TRADE', exact: true }).click()
  await expectBeforeFooter(page, page.locator('.screen-fill'))

  await page.getByRole('button', { name: 'DEBATE', exact: true }).click()
  await page.getByText('Thomas Aeschi', { exact: true }).click()
  await page.getByRole('button', { name: /SINGLE RANDOM DEBATE/ }).click()
  const attack = page.getByRole('button', { name: 'ATTACK', exact: true })
  const outcome = page.getByText(/YOU (?:WON!|LOST)/)
  for (let turn = 0; turn < 5; turn++) {
    await expect(attack.or(outcome)).toBeVisible({ timeout: 5_000 })
    if (await outcome.isVisible()) break
    await attack.click()
  }
  await expect(outcome).toBeVisible({ timeout: 5_000 })
  const debateRecord = mock.getRow()?.debate_record as {
    wins: number
    losses: number
    majorityWins: number
    turnLimitWins: number
  } | null
  expect(debateRecord).not.toBeNull()
  expect(debateRecord?.wins).toBe(
    (debateRecord?.majorityWins ?? 0) + (debateRecord?.turnLimitWins ?? 0),
  )
  expect((debateRecord?.wins ?? 0) + (debateRecord?.losses ?? 0)).toBe(1)

  const fightAgain = page.getByRole('button', { name: 'DEBATE AGAIN' })
  await expect(fightAgain).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Primary' })).toBeHidden()
  await expect(page.getByRole('contentinfo')).toBeHidden()

  await fightAgain.click()
  await expectBeforeFooter(page, page.getByTestId('debate-screen'))
})

test('keeps the footer after pack opening and every information page', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 667 })
  await openSeededApp(page)

  await page.getByRole('button', { name: 'Rip open a pack' }).click()
  await expect(page.getByText('CARD 1 / 5')).toBeVisible({ timeout: 3_000 })
  await expectBeforeFooter(page, page.locator('.screen-transition > div'))

  const pages = [
    { link: /^UPDATES/, heading: 'Updates' },
    { link: 'SCORE METHOD', heading: 'HOW THE SCORES WORK' },
    { link: 'DATA METHOD', heading: 'How personal data becomes game data' },
    { link: 'PRIVACY', heading: 'Privacy' },
    { link: 'PHOTO CREDITS', heading: 'Portrait sources and licences' },
    { link: 'PROJECT NOTICE', heading: 'About this project' },
  ]

  for (const infoPage of pages) {
    await page.getByRole('contentinfo').getByRole('link', { name: infoPage.link, exact: true }).click()
    const heading = page.getByRole('heading', { name: infoPage.heading, exact: true })
    await expect(heading).toBeVisible()
    await expectBeforeFooter(page, page.locator('main'))
  }
})
