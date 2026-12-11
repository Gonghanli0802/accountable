import {
  api,
  expect,
  initialsButton,
  seed,
  signIn,
  signInScreen,
  signedOut,
  test,
  userMenu,
} from './fixtures'

test.beforeAll(() => seed())

test('your initials end the header row, with your name as their tooltip and label', async ({
  page,
}) => {
  await page.goto('/deals')
  await expect(initialsButton(page)).toHaveText('NH')
  const tools = page.locator('.page-header .header-tools')
  await expect(tools.locator('> *').last()).toHaveAccessibleName('Menu for Nina Hart')
  await initialsButton(page).hover()
  await expect(page.getByRole('tooltip')).toHaveText('Nina Hart')
})

test('the menu opens with a click and shows your name, email, the theme and "Sign out"', async ({
  page,
}) => {
  await page.goto('/')
  await expect(initialsButton(page)).toHaveCSS('box-shadow', 'none')
  await initialsButton(page).click()
  // The focus ring stays on the button while the menu is open, though the focus is in the menu.
  await expect(initialsButton(page)).toHaveCSS('box-shadow', 'rgb(17, 138, 178) 0px 0px 0px 2px')
  await expect(userMenu(page)).toContainText('Nina Hart')
  await expect(userMenu(page)).toContainText('nina@example.com')
  await expect(userMenu(page).getByRole('radiogroup', { name: 'Theme' })).toBeVisible()
  await expect(userMenu(page).getByRole('button', { name: 'Sign out' })).toBeVisible()
  // Lined up with the button's right edge.
  const button = await initialsButton(page).boundingBox()
  const menu = await userMenu(page).boundingBox()
  expect(Math.abs(button!.x + button!.width - (menu!.x + menu!.width))).toBeLessThanOrEqual(1)
})

for (const key of ['Enter', 'Space', 'ArrowDown']) {
  test(`the menu opens with ${key}, and Escape puts the focus back`, async ({ page }) => {
    await page.goto('/')
    await initialsButton(page).focus()
    await page.keyboard.press(key)
    await expect(userMenu(page)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(userMenu(page)).toBeHidden()
    await expect(initialsButton(page)).toBeFocused()
  })
}

test('a click outside closes the menu', async ({ page }) => {
  await page.goto('/')
  await initialsButton(page).click()
  await page.getByRole('heading', { level: 1 }).click()
  await expect(userMenu(page)).toBeHidden()
})

test('the arrow keys move between the theme choices and pick, and Tab reaches "Sign out"', async ({
  page,
}) => {
  await page.goto('/')
  await initialsButton(page).click()
  const theme = userMenu(page).getByRole('radiogroup', { name: 'Theme' })
  await expect(theme.getByRole('radio', { name: 'Light' })).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(theme.getByRole('radio', { name: 'Dark' })).toBeChecked()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.keyboard.press('ArrowLeft')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await page.keyboard.press('Tab')
  await expect(userMenu(page).getByRole('button', { name: 'Sign out' })).toBeFocused()
})

test('"Sign out" shows the sign-in screen at /, and signing in again opens the dashboard', async ({
  page,
}) => {
  const deal = (await api.get<{ id: number; name: string }[]>('/deals'))[0]
  await page.goto(`/deals/${deal.id}`)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(deal.name)
  await initialsButton(page).click()
  await userMenu(page).getByRole('button', { name: 'Sign out' }).click()

  await expect(signInScreen(page)).toBeVisible()
  await expect(page).toHaveURL('/')
  expect(await page.evaluate(() => localStorage.getItem('accountable-session'))).toBeNull()

  await signIn(page)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    /^Good (morning|afternoon|evening)$/,
  )
})

test("signing out in one tab signs out the browser's other tabs", async ({ page, context }) => {
  await page.goto('/organizations')
  const other = await context.newPage()
  await other.goto('/deals')
  await expect(other.getByRole('heading', { level: 1 })).toHaveText('Deals')

  await initialsButton(page).click()
  await userMenu(page).getByRole('button', { name: 'Sign out' }).click()
  await expect(signInScreen(other)).toBeVisible()
  await expect(other).toHaveURL('/deals')
})

test.describe('as other teammates', () => {
  test.use({ storageState: signedOut })

  test('the initials and name follow whoever signed in', async ({ page }) => {
    await page.goto('/')
    await signIn(page, 'sam')
    await expect(initialsButton(page, 'Sam Okoro')).toHaveText('SO')
    await initialsButton(page, 'Sam Okoro').click()
    await userMenu(page).getByRole('button', { name: 'Sign out' }).click()

    await signIn(page, 'casey')
    await expect(initialsButton(page, 'casey')).toHaveText('C')
    await initialsButton(page, 'casey').click()
    await expect(userMenu(page)).toContainText('casey@example.com')
  })
})
