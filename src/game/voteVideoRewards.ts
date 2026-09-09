// Module-level store for which vote-video rewards (see ./voteVideos) have
// been claimed by the current account — mirrors achievements.ts's
// subscribe/get/init store pattern. Same "no backend" tradeoff as vouchers
// (see the file-level note in game/vouchers.ts): this only stops a reward
// being claimed twice on this account, not globally.

import { persistRemoteWatchedVideos } from './remoteSave'

type Listener = () => void

let claimed: Set<string> = new Set()
let currentUserId: string | null = null
let listeners: Listener[] = []

/** Hydrates this module-level store from a freshly fetched/created account row. */
export function initVoteVideoRewardsForUser(userId: string, remote: Set<string>): void {
  currentUserId = userId
  claimed = remote
  for (const listener of listeners) listener()
}

export function getClaimedVoteVideos(): Set<string> {
  return claimed
}

export function subscribeVoteVideoRewards(listener: Listener): () => void {
  listeners = [...listeners, listener]
  return () => {
    listeners = listeners.filter((l) => l !== listener)
  }
}

/**
 * Marks a video's reward as claimed. Returns false (and leaves the store
 * untouched) if it was already claimed, so callers only grant packs once.
 */
export function claimVoteVideoReward(videoId: string): boolean {
  if (claimed.has(videoId)) return false
  claimed = new Set(claimed).add(videoId)
  if (currentUserId) persistRemoteWatchedVideos(currentUserId, claimed)
  for (const listener of listeners) listener()
  return true
}
