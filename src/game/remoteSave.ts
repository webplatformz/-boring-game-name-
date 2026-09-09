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
}

interface SavesRow {
  save_state: unknown
  achievements: unknown
  debate_record: unknown
  redeemed_vouchers: unknown
  preferences: unknown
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
  }
}

function bundleFromLocal(): RemoteSaveBundle {
  return {
    saveState: loadSave(),
    achievements: loadAchievementProgress(),
    debateRecord: loadDebateRecord(),
    redeemedVouchers: loadRedeemedVouchers(),
    prefs: loadPrefs(),
  }
}

/**
 * Loads a player's saves row, creating one (seeded from this browser's
 * current localStorage state) if this account has never had one — the
 * one-time "migration" moment for both brand-new and returning players.
 */
export async function fetchOrCreateSave(userId: string): Promise<RemoteSaveBundle> {
  const { data, error } = await supabase
    .from('saves')
    .select('save_state, achievements, debate_record, redeemed_vouchers, preferences')
    .eq('user_id', userId)
    .maybeSingle()

  if (error) throw error
  if (data) return bundleFromRow(data as SavesRow)

  const bundle = bundleFromLocal()
  const { error: insertError } = await supabase.from('saves').insert({
    user_id: userId,
    save_state: bundle.saveState,
    achievements: bundle.achievements,
    debate_record: bundle.debateRecord,
    redeemed_vouchers: [...bundle.redeemedVouchers],
    preferences: bundle.prefs,
  })
  if (insertError) throw insertError

  await supabase.from('profiles').upsert({ id: userId }, { onConflict: 'id' })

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
