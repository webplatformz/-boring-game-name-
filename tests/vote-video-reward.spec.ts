import { expect, test, type Page } from '@playwright/test'
import { mockSupabase } from './supabaseMock'

// A fake YouTube IFrame Player API: fires PLAYING immediately and reports a
// getCurrentTime() that advances with real wall-clock time against a short
// 3-second fake duration, so the app's real "~90% of duration watched"
// tracking logic runs unmodified and reaches the threshold in a few seconds
// instead of the real video's full length.
const FAKE_YT_API = `
  window.YT = {
    PlayerState: { PLAYING: 1, PAUSED: 2, ENDED: 0 },
    Player: function (el, opts) {
      const start = Date.now()
      const duration = 3
      this.getDuration = function () { return duration }
      this.getCurrentTime = function () { return Math.min(duration, (Date.now() - start) / 1000) }
      this.getIframe = function () {
        var iframe = document.createElement('iframe')
        el.appendChild(iframe)
        return iframe
      }
      this.destroy = function () {}
      var events = opts && opts.events
      if (events && events.onReady) events.onReady({ target: this })
      setTimeout(function () {
        if (events && events.onStateChange) events.onStateChange({ target: this, data: 1 })
      }, 0)
    },
  }
  if (window.onYouTubeIframeAPIReady) window.onYouTubeIframeAPIReady()
`

const TRANSPARENT_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
)

async function mockYouTube(page: Page) {
  await page.route('https://www.youtube.com/iframe_api', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/javascript', body: FAKE_YT_API })
  })
  await page.route('https://i.ytimg.com/**', async (route) => {
    await route.fulfill({ status: 200, contentType: 'image/png', body: TRANSPARENT_PNG })
  })
}

async function openApp(page: Page) {
  await mockSupabase(page)
  await mockYouTube(page)
  await page.addInitScript(() => {
    localStorage.setItem('bundeshaus-disclaimer-v1', 'acknowledged')
  })
  await page.goto('/')
}

test('watching a vote-explainer video grants packs on the first watch only, and the earn label disappears', async ({ page }) => {
  await openApp(page)

  await expect(page.getByText('UPCOMING FEDERAL VOTE')).toBeVisible()
  const packsBadge = page.locator('.packs-badge')
  await expect(packsBadge).toContainText('5')
  await expect(page.getByText('WATCH TO EARN 5 PACKS').first()).toBeVisible()

  await page.getByRole('button', { name: /Play the explainer video for Neutrality/ }).click()
  await expect(page.getByText('+5 PACKS!')).toBeVisible({ timeout: 8000 })
  await expect(packsBadge).toContainText('10')

  // The "earn" label for this video is gone the moment it's claimed — even
  // though the other, still-unwatched video's label is still showing.
  await expect(page.getByText('WATCH TO EARN 5 PACKS')).toHaveCount(1)

  // A returning session (new page load, same account) must not grant the
  // reward again — it should just show the already-claimed state, with the
  // earn label still gone.
  await page.reload()
  await expect(page.locator('.packs-badge')).toContainText('10')
  await expect(page.getByText('PACKS CLAIMED')).toBeVisible()
  await expect(page.getByText('WATCH TO EARN 5 PACKS')).toHaveCount(1)

  // The claimed video plays immediately (no play-gate needed once watched)
  // and can be rewatched freely without granting anything a second time.
  await expect(page.locator(`iframe[title="Neutrality Initiative"]`)).toBeVisible()
  await page.waitForTimeout(3500)
  await expect(page.locator('.packs-badge')).toContainText('10')
})
