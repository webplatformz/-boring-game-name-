// Intercepts every Supabase network call the app makes (anonymous sign-in,
// and the `saves`/`profiles` REST endpoints) so Playwright specs run fully
// offline against an in-memory row instead of the real connected project.
//
// Call mockSupabase(page) before page.goto(). Two ways to seed state:
//  - Leave the row unset: the app's fetch-or-create finds no row, so it
//    imports from whatever is already in localStorage at that point — the
//    exact same seeding pattern used before the Supabase migration.
//  - Pass an initial row (or call mock.setRow later): the app finds a row
//    immediately, skipping the import path — use this when a test needs to
//    seed state that should already exist "in the account" from the start
//    (e.g. a save already past its refill due time).
//
// Every field is defaulted to a complete, valid shape (mirroring storage.ts's
// DEFAULT_ACHIEVEMENT_PROGRESS/DEFAULT_DEBATE_RECORD/DEFAULT_PREFS) and
// merged one level deep, so passing e.g. `{ achievements: { unlocked: {...} } }`
// never loses the other achievement fields the app's code assumes exist.

import type { Page } from '@playwright/test'

export const SUPABASE_URL = 'https://frlzjhipasxptjsomgkc.supabase.co'
export const TEST_USER_ID = '00000000-0000-4000-8000-000000000001'

export interface SavesRow {
  save_state: Record<string, unknown>
  achievements: Record<string, unknown>
  debate_record: Record<string, unknown>
  redeemed_vouchers: string[]
  preferences: Record<string, unknown>
  watched_videos: string[]
}

export interface SupabaseMock {
  getRow(): SavesRow | null
  setRow(row: Partial<SavesRow>): void
}

const ZERO_RARITIES = { common: 0, uncommon: 0, rare: 0, ultra: 0, legend: 0, mythic: 0 }

/** A complete, valid SaveState — spread and override in tests that seed a row directly. */
export const DEFAULT_SAVE_STATE = {
  packs: 5,
  owned: {} as Record<number, number>,
  cardsRevealed: 0,
  packsOpened: 0,
  regularPacksOpened: 0,
  refillAt: null as number | null,
  campaign: null,
  debateExhaustion: {} as Record<number, unknown>,
  campaignRecord: {
    campaignsStarted: 0,
    campaignsBanked: 0,
    campaignsLost: 0,
    campaignsAbandoned: 0,
    campaignsCompleted: 0,
    packsAwarded: 0,
    stageWins: { ...ZERO_RARITIES },
    stageLosses: { ...ZERO_RARITIES },
    bankExits: { common: 0, uncommon: 0, rare: 0, ultra: 0, legend: 0 },
  },
}

export const DEFAULT_ACHIEVEMENTS = {
  schemaVersion: 2,
  unlocked: {} as Record<string, number>,
  repeatCompletions: {} as Record<string, number>,
  repeatCycleCompletions: {} as Record<string, number>,
  tradesCompleted: 0,
  tradeSourceRarities: [] as string[],
  streakCurrent: 0,
  streakBest: 0,
  streakLastDate: null as string | null,
  languagesUsed: [] as string[],
  legalPagesOpened: [] as string[],
  contactEmailClicked: false,
  sleeplessTriggered: false,
  mythicDirectPull: false,
  perfectlyMixedTriggered: false,
}

export const DEFAULT_DEBATE_RECORD = { wins: 0, losses: 0, majorityWins: 0, turnLimitWins: 0 }

export const DEFAULT_PREFS = { sortKey: 'rarity', sortDir: -1, rarities: [] as string[], cantons: [] as string[], parties: [] as string[] }

function buildRow(partial?: Partial<SavesRow>): SavesRow {
  return {
    save_state: { ...DEFAULT_SAVE_STATE, ...(partial?.save_state ?? {}) },
    achievements: { ...DEFAULT_ACHIEVEMENTS, ...(partial?.achievements ?? {}) },
    debate_record: { ...DEFAULT_DEBATE_RECORD, ...(partial?.debate_record ?? {}) },
    redeemed_vouchers: partial?.redeemed_vouchers ?? [],
    preferences: { ...DEFAULT_PREFS, ...(partial?.preferences ?? {}) },
    watched_videos: partial?.watched_videos ?? [],
  }
}

function fakeSession(isAnonymous = true) {
  const nowIso = new Date().toISOString()
  return {
    access_token: 'test-access-token',
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    refresh_token: 'test-refresh-token',
    user: {
      id: TEST_USER_ID,
      aud: 'authenticated',
      role: 'authenticated',
      email: isAnonymous ? '' : 'player@example.com',
      phone: '',
      app_metadata: {},
      user_metadata: {},
      identities: isAnonymous ? [] : [{ provider: 'google', id: 'mock-google-id' }],
      created_at: nowIso,
      updated_at: nowIso,
      is_anonymous: isAnonymous,
    },
  }
}

export async function mockSupabase(page: Page, initialRow?: Partial<SavesRow>): Promise<SupabaseMock> {
  let row: SavesRow | null = initialRow ? buildRow(initialRow) : null
  // Flips once the test drives the linkIdentity() redirect through
  // /auth/v1/authorize, so the subsequent PKCE code exchange (and any later
  // /auth/v1/user lookup) reports a linked, non-anonymous session — mirrors
  // linkIdentity() keeping the same user id while dropping is_anonymous.
  let linked = false

  await page.route(`${SUPABASE_URL}/auth/v1/**`, async (route) => {
    const url = route.request().url()
    if (url.includes('/auth/v1/user/identities/authorize')) {
      // linkIdentity() makes an authenticated GET here (not a raw browser
      // navigation) and expects back { url } to then window.location.assign
      // to. Point it straight back at the app's own redirect_to with a fake
      // PKCE code, skipping the real Google consent screen entirely.
      linked = true
      const target = new URL(url)
      const redirectTo = target.searchParams.get('redirect_to') ?? '/'
      const separator = redirectTo.includes('?') ? '&' : '?'
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ url: `${redirectTo}${separator}code=mock-link-code`, provider: 'google' }),
      })
      return
    }
    if (url.includes('/auth/v1/user')) {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(fakeSession(!linked).user) })
      return
    }
    // signup (anonymous sign-in), token (refresh, and the PKCE code exchange
    // after a simulated link) all resolve to a fresh session.
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(fakeSession(!linked)) })
  })

  await page.route(`${SUPABASE_URL}/rest/v1/profiles**`, async (route) => {
    await route.fulfill({ status: 201, contentType: 'application/json', body: '' })
  })

  await page.route(`${SUPABASE_URL}/rest/v1/saves**`, async (route) => {
    const method = route.request().method()
    if (method === 'GET') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(row ? [row] : []),
      })
      return
    }
    if (method === 'POST') {
      const body = route.request().postDataJSON() as Partial<SavesRow>
      row = buildRow(body)
      await route.fulfill({ status: 201, contentType: 'application/json', body: '' })
      return
    }
    if (method === 'PATCH') {
      const body = route.request().postDataJSON() as Partial<SavesRow>
      row = { ...(row ?? buildRow()), ...body }
      await route.fulfill({ status: 204, body: '' })
      return
    }
    await route.continue()
  })

  return {
    getRow: () => row,
    setRow: (next) => {
      row = buildRow({ ...row, ...next })
    },
  }
}
