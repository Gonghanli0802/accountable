import { expect, test as setup } from '@playwright/test'
import { NINA_STATE, signIn } from './fixtures'

setup('sign in as Nina Hart through the form', async ({ page }) => {
  await page.goto('/')
  await signIn(page, 'nina')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    /^Good (morning|afternoon|evening)$/,
  )
  await page.context().storageState({ path: NINA_STATE })
})
