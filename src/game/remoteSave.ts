// Supabase-backed persistence for the player's packs, collection, and stats —
// the account-backed counterpart to storage.ts's localStorage functions.
// Reuses storage.ts's existing default/import logic on first load instead of
// re-implementing it: a brand-new account is seeded from whatever loadSave()
// etc. already produce (real progress for a returning local player, or fresh
// defaults for a genuinely new one).

import { supabase } from '../lib/supabaseClient'
import {
  loadAchievementProgress,
  loadDebateRecord,
  loadPrefs,
  loadRedeemedVouchers,
  loadSave,
  loadWatchedVideos,
  type AchievementProgress,
  type CollectionPrefs,
  type DebateRecord,
  type SaveState,
} from './storage'

export interface RemoteSaveBundle {
  saveState: SaveState
  achievements: AchievementProgress
  debateRecord: DebateRecord
  redeemedVouchers: Set<string>
  prefs: CollectionPrefs
  watchedVideos: Set<string>
}

interface SavesRow {
  save_state: unknown
  achievements: unknown
  debate_record: unknown
  redeemed_vouchers: unknown
  preferences: unknown
  watched_videos: unknown
}

function bundleFromRow(row: SavesRow): RemoteSaveBundle {
  return {
    saveState: row.save_state as SaveState,
    achievements: row.achievements as AchievementProgress,
    debateRecord: row.debate_record as DebateRecord,
    redeemedVouchers: new Set(
      Array.isArray(row.redeemed_vouchers) ? (row.redeemed_vouchers as string[]) : [],
    ),
    prefs: row.preferences as CollectionPrefs,
    watchedVideos: new Set(
      Array.isArray(row.watched_videos) ? (row.watched_videos as string[]) : [],
    ),
  }
}

function bundleFromLocal(): RemoteSaveBundle {
  return {
    saveState: loadSave(),
    achievements: loadAchievementProgress(),
    debateRecord: loadDebateRecord(),
    redeemedVouchers: loadRedeemedVouchers(),
    prefs: loadPrefs(),
    watchedVideos: loadWatchedVideos(),
  }
}

// Consumers outside the useGame tree (useTrainingDebate, Collection's sort/
// filter prefs) need the same bundle without re-fetching or being threaded
// through several hook layers. Since there's only ever one active account per
// tab, caching the last fetch here is simpler than prop-drilling it down —
// by the time those consumers mount, App only renders them once game.state
// .ready is true, which is only after this cache has been populated.
let cachedUserId: string | null = null
let cachedBundle: RemoteSaveBundle | null = null

export function getCachedUserId(): string | null {
  return cachedUserId
}

export function getCachedBundle(): RemoteSaveBundle | null {
  return cachedBundle
}

/**
 * Loads a player's saves row, creating one (seeded from this browser's
 * current localStorage state) if this account has never had one — the
 * one-time "migration" moment for both brand-new and returning players.
 */
export async function fetchOrCreateSave(userId: string): Promise<RemoteSaveBundle> {
  const { data, error } = await supabase
    .from('saves')
    .select('save_state, achievements, debate_record, redeemed_vouchers, preferences, watched_videos')
    .eq('user_id', userId)
    .maybeSingle()

  if (error) throw error
  if (data) {
    const bundle = bundleFromRow(data as SavesRow)
    cachedUserId = userId
    cachedBundle = bundle
    return bundle
  }

  const bundle = bundleFromLocal()
  const { error: insertError } = await supabase.from('saves').insert({
    user_id: userId,
    save_state: bundle.saveState,
    achievements: bundle.achievements,
    debate_record: bundle.debateRecord,
    redeemed_vouchers: [...bundle.redeemedVouchers],
    preferences: bundle.prefs,
    watched_videos: [...bundle.watchedVideos],
  })
  if (insertError) throw insertError

  await supabase.from('profiles').upsert({ id: userId }, { onConflict: 'id' })

  cachedUserId = userId
  cachedBundle = bundle
  return bundle
}

/** Fire-and-forget update of the SaveState portion of a player's row. */
export function persistRemoteSave(userId: string, state: SaveState): void {
  supabase
    .from('saves')
    .update({ save_state: state, updated_at: new Date().toISOString() })
    .eq('user_id', userId)
    .then(({ error }) => {
      if (error) console.error('Failed to persist save to Supabase:', error.message)
    })
}

/** Fire-and-forget update of the achievements portion of a player's row. */
export function persistRemoteAchievements(userId: string, progress: AchievementProgress): void {
  supabase
    .from('saves')
    .update({ achievements: progress, updated_at: new Date().toISOString() })
    .eq('user_id', userId)
    .then(({ error }) => {
      if (error) console.error('Failed to persist achievements to Supabase:', error.message)
    })
}

/** Fire-and-forget update of the debate record portion of a player's row. */
export function persistRemoteDebateRecord(userId: string, record: DebateRecord): void {
  supabase
    .from('saves')
    .update({ debate_record: record, updated_at: new Date().toISOString() })
    .eq('user_id', userId)
    .then(({ error }) => {
      if (error) console.error('Failed to persist debate record to Supabase:', error.message)
    })
}

/** Fire-and-forget update of the redeemed-vouchers portion of a player's row. */
export function persistRemoteRedeemedVouchers(userId: string, redeemed: Set<string>): void {
  supabase
    .from('saves')
    .update({ redeemed_vouchers: [...redeemed], updated_at: new Date().toISOString() })
    .eq('user_id', userId)
    .then(({ error }) => {
      if (error) console.error('Failed to persist redeemed vouchers to Supabase:', error.message)
    })
}

/** Fire-and-forget update of the claimed-vote-video-rewards portion of a player's row. */
export function persistRemoteWatchedVideos(userId: string, watched: Set<string>): void {
  supabase
    .from('saves')
    .update({ watched_videos: [...watched], updated_at: new Date().toISOString() })
    .eq('user_id', userId)
    .then(({ error }) => {
      if (error) console.error('Failed to persist watched videos to Supabase:', error.message)
    })
}

/** Fire-and-forget: marks a player's profile as no longer anonymous once
 * they've linked a permanent identity (e.g. Google). Idempotent. */
export function markProfileNonAnonymous(userId: string): void {
  supabase
    .from('profiles')
    .update({ is_anonymous: false })
    .eq('id', userId)
    .then(({ error }) => {
      if (error) console.error('Failed to mark profile non-anonymous:', error.message)
    })
}

/** Fire-and-forget update of the collection-prefs portion of a player's row. */
export function persistRemotePrefs(userId: string, prefs: CollectionPrefs): void {
  supabase
    .from('saves')
    .update({ preferences: prefs, updated_at: new Date().toISOString() })
    .eq('user_id', userId)
    .then(({ error }) => {
      if (error) console.error('Failed to persist collection prefs to Supabase:', error.message)
    })
}
