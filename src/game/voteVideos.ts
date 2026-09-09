// Data for the "watch the official explainer, earn packs" home-screen
// feature tied to the 27 September 2026 Swiss federal votes. Both videos are
// "Erklärvideo" explainers published on the Federal Council's own YouTube
// channel (Der Schweizerische Bundesrat) — official, neutral government
// material, not campaign content from either side.
import type { TranslationKey } from '../i18n'

export interface VoteVideo {
  /** Stable id used as the claimed-reward key — never change once shipped. */
  id: string
  youtubeId: string
  titleKey: TranslationKey
  summaryKey: TranslationKey
  /** Official admin.ch vote page, linked as the authoritative source. */
  officialUrl: string
  packs: number
}

export const VOTE_VIDEOS: VoteVideo[] = [
  {
    id: 'neutralitaetsinitiative-2026',
    youtubeId: 'JToad2_OXA8',
    titleKey: 'voteVideoNeutralityTitle',
    summaryKey: 'voteVideoNeutralitySummary',
    officialUrl: 'https://www.admin.ch/de/neutralitaetsinitiative',
    packs: 5,
  },
  {
    id: 'ernaehrungsinitiative-2026',
    youtubeId: 'LlklubwO_sM',
    titleKey: 'voteVideoFoodTitle',
    summaryKey: 'voteVideoFoodSummary',
    officialUrl: 'https://www.admin.ch/de/ernaehrungsinitiative',
    packs: 5,
  },
]

/** The votes themselves happen on this date. */
export const VOTE_DATE = '2026-09-27'

// Hide the section as soon as vote day itself is over — it must not still be
// showing (or claimable) once the outcome is decided — then quietly hand the
// home screen back to the normal stats.
const VOTE_FEATURE_EXPIRES_AT = new Date('2026-09-27T23:59:59+02:00').getTime()

export function isVoteFeatureActive(now: number = Date.now()): boolean {
  return now < VOTE_FEATURE_EXPIRES_AT
}
