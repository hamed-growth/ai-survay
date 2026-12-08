import { expect, test } from '@playwright/test'

const viewports = [
  { width: 320, height: 720 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
]

test('login is Persian, RTL, and safely disabled without Supabase configuration', async ({ page }) => {
  await page.goto('/login')

  await expect(page.getByRole('heading', { name: 'ورود مدیر' })).toBeVisible()
  await expect(page.getByLabel('ایمیل مدیر')).toBeDisabled()
  await expect(page.getByLabel('گذرواژه')).toBeDisabled()
  await expect(page.getByRole('button', { name: 'ورود امن' })).toBeDisabled()
  await expect(page.getByText('ابتدا متغیرهای عمومی Supabase را در فایل `.env` تنظیم کنید.')).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
})

for (const viewport of viewports) {
  test(`login has no horizontal overflow at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await page.goto('/login')
    await expect(page.getByRole('heading', { name: 'ورود مدیر' })).toBeVisible()

    const layout = await page.evaluate(() => {
      const card = document.querySelector('.login-card')
      const bounds = card?.getBoundingClientRect()
      return {
        direction: document.documentElement.getAttribute('dir'),
        viewportWidth: document.documentElement.clientWidth,
        documentWidth: document.documentElement.scrollWidth,
        cardLeft: bounds?.left ?? -1,
        cardRight: bounds?.right ?? Number.MAX_SAFE_INTEGER,
      }
    })

    expect(layout.direction).toBe('rtl')
    expect(layout.documentWidth).toBeLessThanOrEqual(layout.viewportWidth)
    expect(layout.cardLeft).toBeGreaterThanOrEqual(0)
    expect(layout.cardRight).toBeLessThanOrEqual(layout.viewportWidth)
  })
}

test('direct access to a protected route redirects to login', async ({ page }) => {
  await page.goto('/employees')

  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByRole('heading', { name: 'ورود مدیر' })).toBeVisible()
})

test('public routing check reaches the live API health route', async ({ page }) => {
  await page.goto('/phase0/routing-check')

  await expect(page.getByRole('heading', { name: 'بررسی مسیر مستقیم' })).toBeVisible()
  await expect(page.getByText('مسیر React و API در دسترس هستند.')).toBeVisible()
})

test('Phase 0 sample Excel is a real XLSX download', async ({ request }) => {
  const response = await request.get('/api/phase0/sample.xlsx')
  const headers = response.headers()
  const body = await response.body()

  expect(response.status()).toBe(200)
  expect(headers['content-type']).toContain('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
  expect(headers['content-disposition']).toContain('phase0-sample-')
  expect(body.subarray(0, 2).toString('hex')).toBe('504b')
})

test('production app serves its local favicon asset', async ({ request }) => {
  const response = await request.get('/favicon.svg')

  expect(response.status()).toBe(200)
  expect(response.headers()['content-type']).toContain('image/svg+xml')
  expect(await response.text()).toContain('viewBox="0 0 64 64"')
})
