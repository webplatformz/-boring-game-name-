import { expect, test, type Page } from '@playwright/test'
import { mockSupabase } from './supabaseMock'

async function openApp(page: Page) {
  await mockSupabase(page)
  await page.addInitScript(() => {
    localStorage.setItem('bundeshaus-disclaimer-v1', 'acknowledged')
  })
  await page.goto('/')
}

test('links a Google account and reflects the linked state after the round-trip', async ({ page }) => {
  await openApp(page)

  const syncButton = page.getByRole('button', { name: 'Link a Google account to sync your save' })
  await expect(syncButton).toBeVisible()
  await syncButton.click()

  await expect(page.getByRole('dialog', { name: 'LINK GOOGLE ACCOUNT' })).toBeVisible()
  await page.getByRole('button', { name: 'CONTINUE WITH GOOGLE' }).click()

  // linkIdentity() navigates the browser away (mocked authorize -> redirect
  // back with a PKCE code) and the app reloads fresh on return.
  await page.waitForURL((url) => url.search.includes('code='))
  await expect(page.getByRole('button', { name: 'Your save is linked to a Google account' })).toBeVisible({ timeout: 10000 })

  await page.getByRole('button', { name: 'Your save is linked to a Google account' }).click()
  await expect(page.getByRole('dialog', { name: 'ACCOUNT LINKED' })).toBeVisible()
})

test('shows an error and stays anonymous when linking is not enabled', async ({ page }) => {
  await mockSupabase(page)
  await page.addInitScript(() => {
    localStorage.setItem('bundeshaus-disclaimer-v1', 'acknowledged')
  })
  await page.route('**/auth/v1/user/identities/authorize**', async (route) => {
    await route.fulfill({
      status: 422,
      contentType: 'application/json',
      body: JSON.stringify({ error: 'manual_linking_disabled', error_description: 'Manual linking is disabled' }),
    })
  })
  await page.goto('/')

  await page.getByRole('button', { name: 'Link a Google account to sync your save' }).click()
  await page.getByRole('button', { name: 'CONTINUE WITH GOOGLE' }).click()

  await expect(page.getByRole('alert')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Link a Google account to sync your save' })).toBeVisible()
})
