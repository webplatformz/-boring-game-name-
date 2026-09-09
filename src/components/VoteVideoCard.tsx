import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { Game } from '../game/useGame'
import type { VoteVideo } from '../game/voteVideos'
import { claimVoteVideoReward, getClaimedVoteVideos, subscribeVoteVideoRewards } from '../game/voteVideoRewards'
import { useI18n } from '../i18n'

const AB = "'Archivo Black',sans-serif"
const MONO = "'IBM Plex Mono',monospace"

// Fraction of the video that must accumulate as real, forward-moving
// playback time before the reward unlocks. Tracking accumulated time (rather
// than just listening for the player's "ended" state) means scrubbing the
// seek bar to the end doesn't count — the clip actually has to play.
const WATCH_THRESHOLD = 0.9
const POLL_MS = 1000

interface YTPlayer {
  getCurrentTime(): number
  getDuration(): number
  getIframe(): HTMLIFrameElement
  destroy(): void
}
interface YTPlayerEvent {
  target: YTPlayer
}
interface YTStateChangeEvent extends YTPlayerEvent {
  data: number
}
interface YTNamespace {
  Player: new (
    el: HTMLElement,
    opts: {
      videoId: string
      playerVars?: Record<string, number | string>
      events?: {
        onReady?: (e: YTPlayerEvent) => void
        onStateChange?: (e: YTStateChangeEvent) => void
      }
    },
  ) => YTPlayer
  PlayerState: { PLAYING: number; PAUSED: number; ENDED: number }
}

declare global {
  interface Window {
    YT?: YTNamespace
    onYouTubeIframeAPIReady?: () => void
  }
}

let apiPromise: Promise<YTNamespace> | null = null

/** Loads the YouTube IFrame Player API script once, shared across every card.
 * Only called once a visitor actually presses play — nothing is requested
 * from YouTube just for the card being on screen. */
function loadYouTubeApi(): Promise<YTNamespace> {
  apiPromise ??= new Promise((resolve) => {
    if (window.YT?.Player) {
      resolve(window.YT)
      return
    }
    const previous = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => {
      previous?.()
      resolve(window.YT!)
    }
    if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
      const script = document.createElement('script')
      script.src = 'https://www.youtube.com/iframe_api'
      document.head.appendChild(script)
    }
  })
  return apiPromise
}

const videoFrame = { position: 'relative' as const, width: '100%', paddingTop: '56.25%', borderRadius: 9, overflow: 'hidden', background: '#000' }
const videoFill = { position: 'absolute' as const, inset: 0, width: '100%', height: '100%', border: 0 }

/** One "watch the official explainer, earn packs" card. Nothing is requested
 * from YouTube until the visitor presses play (a plain thumbnail image sits
 * there until then); once playing, real forward watch-time is tracked via
 * the YouTube IFrame API and the reward is granted once per account, the
 * same trust model as the rest of the app's rewards. The video stays
 * embedded and rewatchable afterward — only the "earn" label goes away. */
export function VoteVideoCard({ game, video }: { game: Game; video: VoteVideo }) {
  const { t } = useI18n()
  const claimedSet = useSyncExternalStore(subscribeVoteVideoRewards, getClaimedVoteVideos)
  const claimed = claimedSet.has(video.id)
  const [justGranted, setJustGranted] = useState(false)
  const [started, setStarted] = useState(false)
  const claimedAtMount = useRef(claimed)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const watchedSecondsRef = useRef(0)
  const lastTimeRef = useRef(0)
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const playerRef = useRef<YTPlayer | null>(null)

  useEffect(() => {
    // Wait for the visitor to press play, and skip instrumenting playback
    // entirely for a video whose reward was already claimed last session —
    // it just shows a plain embed once pressed, below.
    if (!started || claimedAtMount.current) return
    let cancelled = false
    let mountEl: HTMLDivElement | null = null

    const stopPolling = () => {
      if (pollRef.current !== null) {
        clearInterval(pollRef.current)
        pollRef.current = null
      }
    }

    const maybeGrant = () => {
      const player = playerRef.current
      if (!player) return
      const duration = player.getDuration()
      if (!duration) return
      if (watchedSecondsRef.current / duration >= WATCH_THRESHOLD) {
        stopPolling()
        if (claimVoteVideoReward(video.id)) {
          game.grantBonusPacks(video.packs)
          setJustGranted(true)
        }
      }
    }

    loadYouTubeApi().then((YT) => {
      if (cancelled || !containerRef.current) return
      mountEl = document.createElement('div')
      containerRef.current.appendChild(mountEl)

      playerRef.current = new YT.Player(mountEl, {
        videoId: video.youtubeId,
        playerVars: { rel: 0, modestbranding: 1, autoplay: 1 },
        events: {
          // The IFrame API always creates its iframe at a fixed pixel size
          // (640x390 by default) with no responsive sizing of its own — left
          // alone, that overflows and gets clipped by the card's rounded,
          // overflow-hidden frame on a narrow (mobile) viewport. Stretch it
          // to fill the frame instead, same as the plain embed below.
          onReady: (e) => {
            const style = e.target.getIframe().style
            style.position = 'absolute'
            style.inset = '0'
            style.width = '100%'
            style.height = '100%'
            style.border = '0'
          },
          onStateChange: (e) => {
            if (e.data === YT.PlayerState.PLAYING) {
              lastTimeRef.current = playerRef.current?.getCurrentTime() ?? 0
              stopPolling()
              pollRef.current = setInterval(() => {
                const player = playerRef.current
                if (!player) return
                const now = player.getCurrentTime()
                const delta = now - lastTimeRef.current
                // Only accumulate forward, contiguous progress — a seek
                // (backward, or a jump bigger than a poll tick) doesn't count.
                if (delta > 0 && delta <= (POLL_MS / 1000) * 3) {
                  watchedSecondsRef.current += delta
                }
                lastTimeRef.current = now
                maybeGrant()
              }, POLL_MS)
            } else {
              stopPolling()
            }
            if (e.data === YT.PlayerState.ENDED) maybeGrant()
          },
        },
      })
    })

    return () => {
      cancelled = true
      stopPolling()
      playerRef.current?.destroy?.()
      playerRef.current = null
      mountEl?.remove()
    }
    // Reward tracking is set up once playback starts; `claimed` is read once
    // above via claimedAtMount so a grant mid-session doesn't tear the player down.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started, video.id])

  const title = t(video.titleKey)

  return (
    <div style={{ padding: 12, borderRadius: 13, background: '#0B121D', border: '1px solid rgba(234,242,255,.1)', display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div>
        <div style={{ fontFamily: AB, fontSize: 14, color: '#EAF2FF' }}>{title}</div>
        <div style={{ fontFamily: MONO, fontSize: 10.5, lineHeight: 1.5, color: '#9FB6D2', marginTop: 3 }}>{t(video.summaryKey)}</div>
      </div>

      {claimedAtMount.current ? (
        <div style={videoFrame}>
          <iframe
            style={videoFill}
            src={`https://www.youtube-nocookie.com/embed/${video.youtubeId}?rel=0&modestbranding=1`}
            title={title}
            allow="accelerometer; encrypted-media; picture-in-picture"
            allowFullScreen
          />
        </div>
      ) : started ? (
        <div ref={containerRef} style={videoFrame} />
      ) : (
        <button
          type="button"
          onClick={() => setStarted(true)}
          aria-label={t('voteVideoPlayAria', { title })}
          style={{ ...videoFrame, cursor: 'pointer', paddingLeft: 0, paddingRight: 0, paddingBottom: 0, border: 0 }}
        >
          <img
            src={`https://i.ytimg.com/vi/${video.youtubeId}/hqdefault.jpg`}
            alt=""
            style={{ ...videoFill, objectFit: 'cover' }}
          />
          <div style={{ ...videoFill, background: 'rgba(4,7,12,.32)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <div
              style={{
                width: 46,
                height: 46,
                borderRadius: 999,
                background: 'rgba(255,197,61,.94)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 6px 18px rgba(0,0,0,.4)',
              }}
            >
              <div style={{ marginLeft: 3, width: 0, height: 0, borderTop: '9px solid transparent', borderBottom: '9px solid transparent', borderLeft: '15px solid #0A0F18' }} />
            </div>
          </div>
        </button>
      )}

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <a
          href={video.officialUrl}
          target="_blank"
          rel="noreferrer"
          style={{ fontFamily: MONO, fontSize: 8.5, letterSpacing: '.08em', color: '#5C7391' }}
        >
          {t('voteVideoOfficialSource')}
        </a>
        {claimed ? (
          <div
            style={{
              flex: 'none',
              padding: '4px 8px',
              borderRadius: 999,
              fontFamily: MONO,
              fontSize: 8.5,
              letterSpacing: '.08em',
              whiteSpace: 'nowrap',
              color: '#2FD3C4',
              background: 'rgba(47,211,196,.12)',
              border: '1px solid rgba(47,211,196,.4)',
            }}
          >
            {justGranted ? t('voteVideoRewardGranted', { count: video.packs }) : t('voteVideoRewardClaimed')}
          </div>
        ) : (
          <div
            style={{
              flex: 'none',
              padding: '4px 8px',
              borderRadius: 999,
              fontFamily: MONO,
              fontSize: 8.5,
              letterSpacing: '.08em',
              whiteSpace: 'nowrap',
              color: '#FFD87A',
              background: 'rgba(255,197,61,.12)',
              border: '1px solid rgba(255,197,61,.35)',
            }}
          >
            {t('voteVideoRewardPending', { count: video.packs })}
          </div>
        )}
      </div>
    </div>
  )
}
