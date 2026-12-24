import { expect, firstColumn, type Page, seed, test } from './fixtures'
import { atRest, device, isPhone, SIZES, sizeName, swipe, TABLET } from './touch'

test.beforeAll(() => seed())

const TABLES = [
  { path: '/organizations', search: 'Search organizations', rows: 6 },
  { path: '/contacts', search: 'Search contacts', rows: 15 },
  { path: '/deals', search: 'Search deals', rows: 12 },
]

const panel = (page: Page) => page.locator('.table-panel')
const names = (page: Page) => page.locator('tbody tr td:first-child .name-link')

/** What a finger at the middle of each name would touch. */
const namesOnTop = (page: Page) =>
  names(page).evaluateAll((links) =>
    links.every((link) => {
      window.scrollBy(0, link.getBoundingClientRect().top - window.innerHeight / 2)
      const box = link.getBoundingClientRect()
      const at = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
      return link.contains(at)
    }),
  )

for (const size of SIZES) {
  test.describe(`at ${sizeName(size)}`, () => {
    test.use(device(size))

    for (const table of TABLES) {
      test(`${table.path} swipes to its last column, with every name in view`, async ({ page }) => {
        await page.goto(table.path)
        await expect(names(page)).toHaveCount(table.rows)
        const room = await panel(page).evaluate((el) => el.scrollWidth - el.clientWidth)
        const heading = page.locator('thead th').first()
        const headingAt = (await heading.boundingBox())!.x
        // The narrowest screens hold two or three columns, so it takes a few swipes.
        for (let swipes = 0; swipes < 12; swipes += 1) {
          if ((await atRest(panel(page))).x >= room - 1) break
          await swipe(page, panel(page), { x: -size.width / 3 })
        }
        expect((await atRest(panel(page))).x).toBeGreaterThanOrEqual(room - 1)
        await expect(page.getByRole('button', { name: /^Delete / }).first()).toBeInViewport()
        expect((await heading.boundingBox())!.x).toBeCloseTo(headingAt, 0)
        expect(await namesOnTop(page)).toBe(true)
        await expect(panel(page)).toHaveClass(room > 0 ? /scrolled/ : /table-panel$/)
        // The page itself stays still.
        expect(await page.evaluate(() => window.scrollX)).toBe(0)
      })
    }

    test('sorting and searching work by touch', async ({ page }) => {
      await page.goto('/deals')
      await expect(names(page)).toHaveCount(12)
      await page.getByRole('button', { name: 'Name', exact: true }).tap()
      const sorted = await firstColumn(page)
      expect(sorted).toEqual([...sorted].sort((a, b) => a.localeCompare(b)))
      await page.getByRole('button', { name: 'Name', exact: true }).tap()
      expect(await firstColumn(page)).toEqual([...sorted].reverse())

      await page.getByRole('searchbox', { name: 'Search deals' }).tap()
      await page.keyboard.type('pilot')
      await expect(names(page).first()).toContainText(/pilot/i)
      await page.keyboard.type('xyz')
      await expect(page.getByText("No matches for 'pilotxyz'")).toBeVisible()
    })

    test('the status filter works by touch', async ({ page }) => {
      await page.goto('/contacts')
      const filter = page.getByRole('group', { name: 'Status' })
      await filter.getByRole('button', { name: /^Lead/ }).tap()
      await expect(names(page)).toHaveCount(6)
      await expect(filter.getByRole('button', { name: /^Lead/ })).toHaveAttribute(
        'aria-pressed',
        'true',
      )
      await filter.getByRole('button', { name: /^All/ }).tap()
      await expect(names(page)).toHaveCount(15)
    })

    test('the focus is never behind the Name column', async ({ page }) => {
      await page.goto('/deals')
      await expect(names(page)).toHaveCount(12)
      await panel(page).evaluate((el) => el.scrollTo(el.scrollWidth, 0))
      await page.getByRole('searchbox', { name: 'Search deals' }).focus()
      // Through the headings and the first two rows, then back again.
      for (const key of [...Array(18).fill('Tab'), ...Array(18).fill('Shift+Tab')]) {
        await page.keyboard.press(key)
        const hidden = await page.evaluate(async () => {
          await new Promise((settled) => requestAnimationFrame(() => setTimeout(settled)))
          const focused = document.activeElement!
          const cell = focused.closest('td, th')
          if (!cell || cell.matches(':first-child')) return null
          const edge = cell.parentElement!.firstElementChild!.getBoundingClientRect().right
          return focused.getBoundingClientRect().left < edge - 1 ? focused.textContent : null
        })
        expect(hidden, 'behind the names').toBeNull()
      }
    })

    test('a tap on a name opens the record', async ({ page }) => {
      await page.goto('/organizations')
      await names(page).first().tap()
      await expect(page).toHaveURL(/\/organizations\/\d+$/)
    })
  })
}

test.describe('a very long name', () => {
  for (const size of [SIZES[0], TABLET]) {
    test.describe(`at ${sizeName(size)}`, () => {
      test.use(device(size))

      test('wraps in the Name column, which stays narrow', async ({ page }) => {
        await page.route('**/api/organizations', async (route) => {
          const response = await route.fetch()
          const organizations = (await response.json()) as { name: string }[]
          organizations[0].name = 'Rehabilitationskrankenhausverwaltungsgesellschaft'.repeat(3)
          await route.fulfill({ response, json: organizations })
        })
        await page.goto('/organizations')
        await expect(names(page)).toHaveCount(6)
        const width = (await page.locator('thead th').first().boundingBox())!.width
        expect(width).toBeLessThanOrEqual(isPhone(size) ? 128 : 320)
      })
    })
  }
})
