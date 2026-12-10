import {
  API_URL,
  PASSWORD,
  api,
  expect,
  seed,
  signIn,
  signInScreen,
  signedOut,
  test,
} from './fixtures'

test.beforeAll(() => seed())

/** A refused sign-in or session shows as a 401 in the console and the network. */
const REFUSED = /401/

test.describe('signed out', () => {
  test.use({ storageState: signedOut })

  test('every section, a record page and "Not found" show the sign-in screen at their own address, without asking the API', async ({
    page,
  }) => {
    const deal = (await api.get<{ id: number }[]>('/deals'))[0]
    const apiRequests: string[] = []
    page.on('request', (request) => {
      if (request.url().includes('/api/')) apiRequests.push(request.url())
    })
    for (const path of [
      '/',
      '/organizations',
      '/contacts',
      '/deals',
      '/pipeline',
      `/deals/${deal.id}`,
      '/deals/abc',
      '/nowhere',
    ]) {
      await page.goto(path)
      await expect(signInScreen(page)).toBeVisible()
      await expect(page).toHaveURL(path)
      // No rail and no page header.
      await expect(page.getByRole('navigation')).toHaveCount(0)
      await expect(page.locator('.page-header')).toHaveCount(0)
    }
    expect(apiRequests).toEqual([])
  })

  test('the API refuses a request with no token', async () => {
    for (const path of ['/deals', '/dashboard', '/me', '/stages']) {
      const response = await fetch(`${API_URL}${path}`)
      expect(response.status, path).toBe(401)
      expect(await response.json()).toEqual({ errors: { sign_in: 'Sign in to continue' } })
    }
    const write = await fetch(`${API_URL}/organizations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer not-a-token' },
      body: JSON.stringify({ name: 'Nobody signed in' }),
    })
    expect(write.status).toBe(401)
  })

  test('empty fields, then a wrong password, keeping what was typed', async ({
    page,
    allowProblems,
  }) => {
    allowProblems(REFUSED)
    await page.goto('/')
    await page.getByRole('button', { name: 'Sign in' }).click()
    await expect(page.getByText('Enter your email')).toBeVisible()
    await expect(page.getByText('Enter your password')).toBeVisible()

    await page.getByLabel('Email').fill('nina@example.com')
    await page.getByLabel('Password').fill('not-her-password')
    await page.getByLabel('Password').press('Enter')
    await expect(page.getByRole('alert')).toHaveText('Wrong email or password')
    await expect(page.getByLabel('Email')).toHaveValue('nina@example.com')
    await expect(page.getByLabel('Password')).toHaveValue('not-her-password')
    await expect(signInScreen(page)).toBeVisible()
  })

  test("lists local mode's made-up teammates", async ({ page }) => {
    await page.goto('/')
    await expect(page.getByText(/^Local mode: sign in as/)).toHaveText(
      `Local mode: sign in as Nina Hart nina@example.com, Sam Okoro sam@example.com, casey casey@example.com, with the password ${PASSWORD}.`,
    )
  })

  test('a link to a deal opened while signed out leads to that deal after signing in', async ({
    page,
  }) => {
    const deal = (await api.get<{ id: number; name: string }[]>('/deals')).find(
      (d) => d.name === 'Multi-site expansion',
    )!
    await page.goto(`/deals/${deal.id}`)
    await signIn(page, 'sam')
    await expect(page).toHaveURL(`/deals/${deal.id}`)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Multi-site expansion')
  })

  test('signing in on one page signs in another page already open', async ({ page, context }) => {
    const other = await context.newPage()
    await other.goto('/organizations')
    await expect(signInScreen(other)).toBeVisible()

    await page.goto('/')
    await signIn(page)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      /^Good (morning|afternoon|evening)$/,
    )
    await expect(other.getByRole('heading', { level: 1 })).toHaveText('Organizations')
  })

  test('a session the backend refuses shows the sign-in screen, and after signing in, the same page', async ({
    page,
    allowProblems,
  }) => {
    allowProblems(REFUSED)
    const deal = (await api.get<{ id: number; name: string }[]>('/deals'))[0]
    // A session kept from before that the backend no longer accepts.
    await page.addInitScript(() => {
      if (!sessionStorage.getItem('opened')) {
        sessionStorage.setItem('opened', 'yes')
        localStorage.setItem('accountable-session', 'a-session-that-has-ended')
      }
    })
    await page.goto(`/deals/${deal.id}`)
    await expect(signInScreen(page)).toBeVisible()
    await expect(page).toHaveURL(`/deals/${deal.id}`)

    await signIn(page)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(deal.name)
    await expect(page).toHaveURL(`/deals/${deal.id}`)
  })
})

test('signing out in another tab shows the sign-in screen here, at the same address', async ({
  page,
  context,
}) => {
  const deal = (await api.get<{ id: number; name: string }[]>('/deals'))[0]
  await page.goto(`/deals/${deal.id}`)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(deal.name)

  const other = await context.newPage()
  await other.goto('/')
  await other.evaluate(() => localStorage.removeItem('accountable-session'))

  await expect(signInScreen(page)).toBeVisible()
  await expect(page).toHaveURL(`/deals/${deal.id}`)
  await signIn(page)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(deal.name)
})
