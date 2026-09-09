import type { Game } from '../game/useGame'
import { VOTE_VIDEOS } from '../game/voteVideos'
import { useI18n } from '../i18n'
import { VoteVideoCard } from './VoteVideoCard'

const MONO = "'IBM Plex Mono',monospace"

/** Replaces the pack-opening stat tiles on Home in the run-up to the
 * 27 Sept 2026 federal votes: watch each official explainer video, earn
 * packs. See game/voteVideos.ts for the expiry that reverts Home to the
 * normal stats afterward. */
export function VoteEngagement({ game }: { game: Game }) {
  const { t } = useI18n()

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div>
        <div style={{ fontFamily: MONO, fontSize: 9, letterSpacing: '.14em', color: '#FFD87A' }}>
          {t('voteEngagementEyebrow')}
        </div>
        <div style={{ fontFamily: MONO, fontSize: 10, lineHeight: 1.5, color: '#7690AE', marginTop: 2 }}>
          {t('voteEngagementSubtitle', { count: VOTE_VIDEOS[0].packs })}
        </div>
      </div>
      {VOTE_VIDEOS.map((video) => (
        <VoteVideoCard key={video.id} game={game} video={video} />
      ))}
      <div style={{ fontFamily: MONO, fontSize: 8.5, lineHeight: 1.5, color: '#3E5170' }}>
        {t('voteVideoDisclaimer')}
      </div>
    </div>
  )
}
