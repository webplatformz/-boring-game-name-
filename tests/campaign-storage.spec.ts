import { expect, test, type Page } from '@playwright/test'
import { mockSupabase, type SupabaseMock } from './supabaseMock'

const SAVE_KEY = 'bundeshaus-pack-v1'
const PLAYER_ID = 4053
const COMMON_OPPONENT_ID = 4296

const emptyCampaignRecord = () => ({
  campaignsStarted: 0,
  campaignsBanked: 0,
  campaignsLost: 0,
  campaignsAbandoned: 0,
  campaignsCompleted: 0,
  packsAwarded: 0,
  stageWins: {
    common: 0,
    uncommon: 0,
    rare: 0,
    ultra: 0,
    legend: 0,
    mythic: 0,
  },
  stageLosses: {
    common: 0,
    uncommon: 0,
    rare: 0,
    ultra: 0,
    legend: 0,
    mythic: 0,
  },
  bankExits: {
    common: 0,
    uncommon: 0,
    rare: 0,
    ultra: 0,
    legend: 0,
  },
})

const freshCampaign = () => ({
  version: 1,
  id: 'campaign-test',
  playerId: PLAYER_ID,
  stageIndex: 0,
  phase: 'in-duel',
  unbankedPacks: 0,
  duel: {
    version: 1,
    playerId: PLAYER_ID,
    opponentId: COMMON_OPPONENT_ID,
    phase: 'awaiting-action',
    poll: {
      firmPlayer: 0,
      ratherPlayer: 12,
      undecided: 88,
      ratherOpponent: 0,
      firmOpponent: 0,
    },
    playerAction: null,
    oppAction: null,
    lastTurn: null,
    turn: 1,
    winner: null,
  },
})

async function openWithSave(page: Page, save: Record<string, unknown>): Promise<SupabaseMock> {
  // No initial row: the app finds none and imports from localStorage below,
  // exactly like the pre-Supabase local-only save did.
  const mock = await mockSupabase(page)
  await page.addInitScript(
    ({ key, save }) => {
      localStorage.setItem('bundeshaus-disclaimer-v1', 'acknowledged')
      localStorage.setItem('bundeshaus-language-v1', 'en')
      // First-pull is pre-unlocked so its bonus pack doesn't shift the pack
      // counts these tests assert on.
      localStorage.setItem('bundeshaus-achievements-v1', JSON.stringify({ unlocked: { 'first-pull': Date.now() } }))
      localStorage.setItem(key, JSON.stringify(save))
    },
    { key: SAVE_KEY, save },
  )
  await page.goto('/')
  return mock
}

function readSave(mock: SupabaseMock): Record<string, unknown> {
  const state = mock.getRow()?.save_state
  if (!state) throw new Error('expected the mocked row to already hold a save_state')
  return state
}

test('legacy saves receive campaign defaults', async ({ page }) => {
  const mock = await openWithSave(page, {
    packs: 10,
    owned: {},
    cardsRevealed: 0,
    packsOpened: 0,
    regularPacksOpened: 0,
    refillAt: null,
  })
  await expect(page.locator('.packs-badge')).toBeVisible()

  const save = readSave(mock)
  expect(save.campaign).toBeNull()
  expect(save.debateExhaustion).toEqual({})
  expect(save.campaignRecord).toEqual(emptyCampaignRecord())
})

test('malformed campaigns and expired exhaustion are discarded as units', async ({
  page,
}) => {
  const future = Date.now() + 60_000
  const mock = await openWithSave(page, {
    packs: 10,
    owned: { [PLAYER_ID]: 1 },
    cardsRevealed: 0,
    packsOpened: 0,
    regularPacksOpened: 0,
    refillAt: null,
    campaign: { ...freshCampaign(), unbankedPacks: 99 },
    debateExhaustion: {
      [PLAYER_ID]: { count: 2, resetAt: Date.now() - 1 },
      [COMMON_OPPONENT_ID]: { count: 1, resetAt: future },
    },
    campaignRecord: {
      ...emptyCampaignRecord(),
      campaignsStarted: -1,
      stageWins: { common: 3.5 },
    },
  })
  await expect(page.locator('.packs-badge')).toBeVisible()

  const save = readSave(mock)
  expect(save.campaign).toBeNull()
  expect(save.debateExhaustion).toEqual({
    [COMMON_OPPONENT_ID]: { count: 1, resetAt: future },
  })
  const campaignRecord = save.campaignRecord as ReturnType<typeof emptyCampaignRecord>
  expect(campaignRecord.campaignsStarted).toBe(0)
  expect(campaignRecord.stageWins).toEqual(
    emptyCampaignRecord().stageWins,
  )
})

test('unrelated pack completion preserves campaign state', async ({ page }) => {
  const campaign = freshCampaign()
  const campaignRecord = {
    ...emptyCampaignRecord(),
    campaignsStarted: 1,
  }
  const resetAt = Date.now() + 60_000
  const debateExhaustion = {
    [COMMON_OPPONENT_ID]: { count: 1, resetAt },
  }
  const mock = await openWithSave(page, {
    packs: 10,
    owned: { [PLAYER_ID]: 1 },
    cardsRevealed: 0,
    packsOpened: 0,
    regularPacksOpened: 0,
    refillAt: null,
    campaign,
    debateExhaustion,
    campaignRecord,
  })

  await page.getByRole('button', { name: 'Rip open a pack' }).click()
  await expect(page.getByText('CARD 1 / 5')).toBeVisible({ timeout: 3_000 })
  await page.getByRole('button', { name: 'SKIP ALL →' }).click()

  await expect.poll(() => readSave(mock)?.packsOpened).toBe(1)
  const save = readSave(mock)
  expect(save.campaign).toEqual(campaign)
  expect(save.debateExhaustion).toEqual(debateExhaustion)
  expect(save.campaignRecord).toEqual(campaignRecord)
})

test('the Trade screen excludes the copy reserved by an active campaign', async ({
  page,
}) => {
  await openWithSave(page, {
    packs: 10,
    owned: { [PLAYER_ID]: 5 },
    cardsRevealed: 0,
    packsOpened: 0,
    regularPacksOpened: 0,
    refillAt: null,
    campaign: freshCampaign(),
  })

  await page.getByRole('button', { name: 'TRADE', exact: true }).click()
  await page.getByRole('button', { name: 'LEGENDARY', exact: true }).click()

  await expect(page.getByText('4 avail', { exact: true })).toBeVisible()
})
