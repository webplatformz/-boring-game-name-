import { useI18n } from '../i18n'

const MONO = "'IBM Plex Mono',monospace"

/** Full-screen gate shown while auth/the initial save fetch resolves, or on failure. */
export function AccountGate({ error }: { error?: string | null }) {
  const { t } = useI18n()

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 100,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        textAlign: 'center',
        background: 'radial-gradient(120% 55% at 50% 0%, #16233A 0%, #070C13 58%)',
        animation: 'fadeIn 200ms ease-out backwards',
      }}
    >
      <div style={{ display: 'grid', gap: 12, maxWidth: 360, justifyItems: 'center' }}>
        <div style={{ fontFamily: MONO, fontSize: 11, letterSpacing: '.18em', color: '#FFC53D' }}>
          {error ? t('accountErrorTitle') : t('accountLoadingTitle')}
        </div>
        {error && (
          <>
            <p style={{ margin: 0, color: '#B8C8DC', fontSize: 14, lineHeight: 1.55 }}>
              {t('accountErrorBody')}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              style={{
                padding: '12px 20px',
                borderRadius: 10,
                background: '#FFC53D',
                color: '#07101A',
                fontFamily: MONO,
                fontSize: 12,
                fontWeight: 800,
                letterSpacing: '.08em',
              }}
            >
              {t('accountRetry')}
            </button>
          </>
        )}
      </div>
    </div>
  )
}
