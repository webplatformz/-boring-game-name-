import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useAuth } from '../auth/AuthProvider'
import { useI18n } from '../i18n'
import { CloudSyncIcon } from './CloudSyncIcon'

const AB = "'Archivo Black',sans-serif"
const MONO = "'IBM Plex Mono',monospace"

/** Lets a player link their anonymous save to a Google account, so it
 * carries over to a different browser/device. Link-only — once linked there
 * is no way back to anonymous (see the handoff for why unlinking isn't
 * offered: Supabase's unlinkIdentity() requires 2+ identities, and an
 * anonymous sign-in never creates one). */
export function AccountLinkModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n()
  const { isAnonymous, linkGoogle } = useAuth()
  const [busy, setBusy] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    if (open) {
      setBusy(false)
      setErrorMessage(null)
    }
  }, [open])

  if (!open) return null

  const handleLink = async () => {
    if (busy) return
    setBusy(true)
    setErrorMessage(null)
    const { error } = await linkGoogle()
    if (error) {
      setBusy(false)
      setErrorMessage(t('accountLinkError'))
    }
    // No error: the browser is navigating away to Google, so `busy` stays
    // true (shown as "redirecting…") until this component unmounts.
  }

  return createPortal(
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 50,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'rgba(4,7,12,.86)',
        backdropFilter: 'blur(4px)',
        padding: 20,
        animation: 'fadeIn 200ms ease-out backwards',
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isAnonymous ? t('accountLinkModalTitle') : t('accountLinkedModalTitle')}
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 360,
          borderRadius: 16,
          background: '#0B121D',
          border: '1px solid rgba(234,242,255,.12)',
          padding: '22px 20px',
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
          animation: 'riseIn 200ms ease-out backwards',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <CloudSyncIcon size={16} color={isAnonymous ? '#9FB6D2' : '#2FD3C4'} />
            <div style={{ fontFamily: AB, fontSize: 16, letterSpacing: '.02em', color: '#EAF2FF' }}>
              {isAnonymous ? t('accountLinkModalTitle') : t('accountLinkedModalTitle')}
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label={t('accountLinkCloseAria')}
            style={{ color: '#5C7391', fontSize: 20, lineHeight: 1, padding: 4 }}
          >
            ×
          </button>
        </div>

        {isAnonymous ? (
          <>
            <div style={{ fontFamily: MONO, fontSize: 11, color: '#9FB6D2', lineHeight: 1.5 }}>
              {t('accountLinkModalSubtitle')}
            </div>
            {errorMessage && (
              <div role="alert" style={{ fontFamily: MONO, fontSize: 10.5, letterSpacing: '.04em', color: '#FF6B6B' }}>
                {errorMessage}
              </div>
            )}
            <button
              onClick={() => void handleLink()}
              disabled={busy}
              style={{
                padding: '13px 18px',
                borderRadius: 11,
                textAlign: 'center',
                fontFamily: AB,
                fontSize: 13,
                letterSpacing: '.06em',
                background: busy ? 'rgba(234,242,255,.05)' : 'linear-gradient(100deg,#FFC53D,#FF9E3D)',
                color: busy ? '#3E5170' : '#0A0F18',
              }}
            >
              {busy ? t('accountLinkRedirecting') : t('accountLinkAction')}
            </button>
          </>
        ) : (
          <div style={{ fontFamily: MONO, fontSize: 11, color: '#9FB6D2', lineHeight: 1.5 }}>
            {t('accountLinkedModalBody')}
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}
