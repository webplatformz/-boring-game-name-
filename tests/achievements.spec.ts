import { expect, test, type Page } from '@playwright/test'
import { mockSupabase, type SupabaseMock } from './supabaseMock'

// No initial row: the app finds none and imports from localStorage below —
// this reproduces storage.ts's real legacy-save normalization (e.g.
// `regularPacksOpened` defaulting from `packsOpened`), which some of these
// tests depend on, exactly like the pre-Supabase local-only save did.
async function openApp(
  page: Page,
  save: Record<string, unknown>,
  achievementProgress?: Record<string, unknown>,
  debateRecord?: Record<string, unknown>,
): Promise<SupabaseMock> {
  const mock = await mockSupabase(page)
  await page.addInitScript(
    ({ save, achievementProgress, debateRecord }) => {
      localStorage.setItem('bundeshaus-disclaimer-v1', 'acknowledged')
      localStorage.setItem('bundeshaus-language-v1', 'en')
      localStorage.setItem('bundeshaus-pack-v1', JSON.stringify(save))
      if (achievementProgress) {
        localStorage.setItem('bundeshaus-achievements-v1', JSON.stringify(achievementProgress))
      }
      if (debateRecord) {
        localStorage.setItem('bundeshaus-battle-v2', JSON.stringify(debateRecord))
      }
    },
    { save, achievementProgress, debateRecord },
  )
  await page.goto('/')
  return mock
}

test('opening the first pack unlocks First Pull, shows a toast, and grants a bonus pack', async ({ page }) => {
  const mock = await openApp(page, { packs: 10, owned: {}, cardsRevealed: 0, packsOpened: 0, refillAt: null })

  await page.getByRole('button', { name: 'Rip open a pack' }).click()
  await expect(page.getByText('CARD 1 / 5')).toBeVisible({ timeout: 3_000 })
  await page.getByRole('button', { name: 'SKIP ALL →' }).click()

  const toast = page.getByRole('status')
  await expect(toast).toBeVisible()
  await expect(toast).toContainText('ACHIEVEMENT UNLOCKED')
  await expect(toast).toContainText('First Pull')
  await expect(toast).toContainText('+1 PACK')

  // Opening 1 pack costs 1, the achievement reward grants 1 back — net unchanged.
  expect(mock.getRow()?.save_state).toMatchObject({ packs: 10, packsOpened: 1 })

  await toast.getByRole('button').click()
  await expect(page).toHaveURL(/#achievements$/)
  const achievementsPage = page.getByRole('main')
  await expect(achievementsPage.getByText('ACHIEVEMENTS', { exact: true })).toBeVisible()
  await expect(achievementsPage.getByText('1 OF 30 UNLOCKED')).toBeVisible()
  await expect(achievementsPage.getByText('First Pull', { exact: true })).toBeVisible()
  await expect(page.locator('#achievement-first-pull')).toBeFocused()
  await page.getByRole('button', { name: '← BACK TO GAME' }).click()
  await page.getByLabel('Open achievements').click()
  await expect(page.locator('#achievement-first-pull')).not.toBeFocused()
})

test('migrates historical pack progress and grants every missed repeat reward once', async ({ page }) => {
  const mock = await openApp(
    page,
    { packs: 10, owned: {}, cardsRevealed: 1250, packsOpened: 250, refillAt: null },
    { unlocked: { 'first-pull': 1, 'pack-opener-10': 1 } },
  )

  const toast = page.getByRole('status')
  await expect(toast).toContainText('Pack Opener Pro')
  await expect(toast).toContainText('+6 PACKS')

  expect(mock.getRow()?.save_state).toMatchObject({ packs: 16, regularPacksOpened: 250 })

  const progress = mock.getRow()?.achievements
  expect(progress).toMatchObject({
    schemaVersion: 2,
    repeatCompletions: { 'pack-opener-100': 2 },
    repeatCycleCompletions: { 'pack-opener-100': 2 },
  })

  await toast.getByRole('button').click()
  const achievement = page.locator('#achievement-pack-opener-100')
  await expect(achievement).toBeFocused()
  await expect(achievement.locator('[data-icon="repeat"]')).toBeVisible()
  await expect(achievement).toContainText('COMPLETED 2×')
  await expect(achievement).toContainText('50 / 100')
})

test('grants repeat and one-time rewards together at the 1,000-pack milestone', async ({ page }) => {
  const mock = await openApp(
    page,
    { packs: 10, owned: {}, cardsRevealed: 5000, packsOpened: 1000, regularPacksOpened: 1000, refillAt: null },
    { unlocked: { 'first-pull': 1, 'pack-opener-10': 1 } },
  )

  await expect.poll(() => (mock.getRow()?.save_state as { packs?: number } | undefined)?.packs).toBe(45)

  const progress = mock.getRow()?.achievements as { unlocked: Record<string, number>; repeatCompletions: Record<string, number> }
  expect(progress.unlocked).toHaveProperty('pack-opener-1000')
  expect(progress.repeatCompletions['pack-opener-100']).toBe(10)
})

test('a broken streak resets only its current reward cycle', async ({ page }) => {
  const mock = await openApp(
    page,
    { packs: 10, owned: {}, cardsRevealed: 0, packsOpened: 0, regularPacksOpened: 0, refillAt: null },
    {
      unlocked: { 'first-pull': 1, 'daily-login-7': 1 },
      repeatCompletions: { 'daily-login-7': 2 },
      repeatCycleCompletions: { 'daily-login-7': 2 },
      streakCurrent: 14,
      streakBest: 14,
      streakLastDate: '2000-01-01',
    },
  )

  await expect(page.locator('.packs-badge')).toBeVisible()
  const streakProgress = mock.getRow()?.achievements
  expect(streakProgress).toMatchObject({
    streakCurrent: 0,
    repeatCompletions: { 'daily-login-7': 2 },
    repeatCycleCompletions: { 'daily-login-7': 0 },
  })

  await page.getByRole('button', { name: 'Rip open a pack' }).click()
  await expect(page.getByText('CARD 1 / 5')).toBeVisible({ timeout: 3_000 })
  await page.getByRole('button', { name: 'SKIP ALL →' }).click()
  await expect.poll(() => {
    const progress = mock.getRow()?.achievements as {
      streakCurrent: number
      repeatCompletions: Record<string, number>
      repeatCycleCompletions: Record<string, number>
    }
    return {
      streakCurrent: progress.streakCurrent,
      total: progress.repeatCompletions['daily-login-7'],
      cycle: progress.repeatCycleCompletions['daily-login-7'],
    }
  }).toEqual({ streakCurrent: 1, total: 2, cycle: 0 })
})

test('unlocks the two new achievements from their persisted event progress', async ({ page }) => {
  const mock = await openApp(
    page,
    { packs: 10, owned: {}, cardsRevealed: 0, packsOpened: 0, regularPacksOpened: 0, refillAt: null },
    {
      unlocked: {},
      tradeSourceRarities: ['common', 'uncommon', 'rare', 'ultra', 'legend'],
      perfectlyMixedTriggered: true,
    },
  )

  await expect.poll(() => (mock.getRow()?.save_state as { packs?: number } | undefined)?.packs).toBe(20)
  const progress = mock.getRow()?.achievements as { unlocked: Record<string, number> }
  expect(progress.unlocked).toHaveProperty('across-the-aisle')
  expect(progress.unlocked).toHaveProperty('perfectly-mixed')
})

test('unlocks persisted debate and campaign achievements with repeat thresholds', async ({
  page,
}) => {
  const resetAt = Date.now() + 60_000
  const mock = await openApp(
    page,
    {
      packs: 10,
      owned: { 4053: 5 },
      cardsRevealed: 0,
      packsOpened: 0,
      regularPacksOpened: 0,
      refillAt: null,
      debateExhaustion: { 4053: { count: 5, resetAt } },
      campaignRecord: {
        campaignsStarted: 100,
        campaignsBanked: 1,
        campaignsLost: 51,
        campaignsAbandoned: 1,
        campaignsCompleted: 1,
        packsAwarded: 100,
        stageWins: {
          common: 1,
          uncommon: 1,
          rare: 1,
          ultra: 1,
          legend: 1,
          mythic: 1,
        },
        stageLosses: {
          common: 50,
          uncommon: 0,
          rare: 0,
          ultra: 0,
          legend: 0,
          mythic: 0,
        },
        bankExits: {
          common: 1,
          uncommon: 1,
          rare: 1,
          ultra: 1,
          legend: 1,
        },
      },
    },
    undefined,
    { wins: 50, losses: 1, majorityWins: 50, turnLimitWins: 0 },
  )

  await expect
    .poll(() => {
      const progress = mock.getRow()?.achievements as
        | { unlocked: Record<string, number>; repeatCompletions: Record<string, number> }
        | undefined
      if (!progress) return null
      return {
        unlocked: [
          'first-debate',
          'seasoned-debater',
          'safe-hands',
          'mandate-secured',
          'exit-strategy',
          'campaign-treasury',
          'on-the-campaign-trail',
          'full-mobilisation',
        ].every((id) => id in progress.unlocked),
        debateRepeats: progress.repeatCompletions['seasoned-debater'],
        campaignRepeats: progress.repeatCompletions['on-the-campaign-trail'],
      }
    })
    .toEqual({
      unlocked: true,
      debateRepeats: 1,
      campaignRepeats: 1,
    })

  expect((mock.getRow()?.save_state as { packs: number }).packs).toBe(30)
})

test('a legacy save that already qualifies for an achievement grants exactly one bonus pack, not two', async ({ page }) => {
  // Regression test: React StrictMode double-invokes mount effects in dev, and
  // the achievement-unlock effect used to grant bonus packs for every
  // invocation instead of once per achievement (see markAchievementsUnlocked).
  const mock = await openApp(page, { packs: 10, owned: {}, cardsRevealed: 5, packsOpened: 1, refillAt: null })

  const toast = page.getByRole('status')
  await expect(toast).toBeVisible()
  await expect(page.getByRole('status')).toHaveCount(1)

  expect(mock.getRow()?.save_state).toMatchObject({ packs: 11 })

  const achievements = mock.getRow()?.achievements as { unlocked: Record<string, number> }
  expect(Object.keys(achievements.unlocked)).toEqual(['first-pull'])
})

test('an achievement pack does not reset an independent refill timer', async ({ page }) => {
  // The player was out of packs with a refill already due when the "First Pull"
  // achievement fired. Loading grants the automatic pack and the achievement
  // adds another pack without cancelling the next automatic refill.
  const mock = await openApp(page, {
    packs: 0,
    owned: {},
    cardsRevealed: 5,
    packsOpened: 1,
    refillAt: Date.now() + 300,
  })

  await expect(page.getByRole('status')).toBeVisible()

  // The achievement reward remains, and the due automatic interval adds one
  // pack without resetting the cadence.
  await page.waitForTimeout(1_500)

  const stored = mock.getRow()?.save_state as { packs: number; refillAt: number | null }
  expect(stored.packs).toBe(2)
  expect(stored.refillAt).not.toBeNull()
})

test('an automatic refill never reduces a bonus-pack balance above its cap', async ({
  page,
}) => {
  const mock = await openApp(page, {
    packs: 0,
    owned: {},
    cardsRevealed: 5_000,
    packsOpened: 1_000,
    regularPacksOpened: 1_000,
    refillAt: Date.now() + 1_000,
  })
  await expect(page.getByRole('status')).toBeVisible()

  await expect.poll(() => (mock.getRow()?.save_state as { packs?: number } | undefined)?.packs).toBeGreaterThan(5)
  const rewardedPacks = (mock.getRow()?.save_state as { packs: number }).packs

  await page.waitForTimeout(1_500)
  const stored = mock.getRow()?.save_state as { packs: number; refillAt: number | null }
  expect(stored.packs).toBe(rewardedPacks)
  expect(stored.refillAt).toBeNull()
})
