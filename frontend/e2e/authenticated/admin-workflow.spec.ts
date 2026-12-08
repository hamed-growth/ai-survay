import { expect, test, type Page, type Route } from '@playwright/test'
import { readFile } from 'node:fs/promises'

const admin = { user_id: '10000000-0000-0000-0000-000000000001', email: 'admin@example.test' }
const refs = {
  departments: [{ id: 'dept-1', name: 'واحد آزمایشی', is_active: true }],
  job_titles: [{ id: 'job-1', name: 'تحلیل‌گر آزمایشی', is_active: true }],
  categories: [{ id: 'cat-1', name_fa: 'دسته آزمایشی', is_active: true }],
  services: [{
    id: 'service-1', name_fa: 'سرویس آزمایشی', name_en: 'Demo AI',
    category_id: 'cat-1', logo_url: '/logos/chatgpt.svg', features_applicable: true, is_active: true,
  }],
  features: [],
  purposes: [],
  plans: [
    { id: 'plan-free', service_id: 'service-1', name_fa: 'رایگان', plan_type: 'free', price_amount: 0, currency: 'USD', is_active: true },
    { id: 'plan-paid', service_id: 'service-1', name_fa: 'حرفه‌ای', plan_type: 'paid', price_amount: 10, currency: 'USD', is_active: true },
  ],
}

const dashboard = {
  filters: {},
  kpis: {
    unique_employees: 3, completed_interviews: 2, incomplete_interviews: 1, current_users: 2,
    non_user_employees: 1, service_selections: 4, services_in_use: 2, future_need_services: 2,
    departments_surveyed: 1, paid_applicants: 2, purchase_or_upgrade_requests: 1,
    personal_subscriptions_needing_company_funding: 1, paid_applicant_percent: 100,
    paid_applicant_percent_denominator: 2,
  },
  charts: {
    service_users: [{ id: 'service-1', name: 'سرویس آزمایشی', count: 2 }],
    purchase_decisions: [{ id: 'new_purchase', name: 'خرید جدید', count: 1 }],
  },
  purchase_requirements: [{ plan_id: 'plan-paid', service: 'سرویس آزمایشی', plan: 'حرفه‌ای', applicants: 1, new_purchase_requests: 1, upgrade_requests: 0, price_amount: null, currency: 'USD', estimated_monthly: null, estimated_annual: null }],
  meta: { purchase_price_unknown: 1 },
}

test('mocked admin can open dashboard, begin a wizard, and see conditional payer questions', async ({ page }) => {
  const { dashboardQueries, referenceQueries } = await installLocalMocks(page)
  await page.goto('/login')
  await page.getByLabel('ایمیل مدیر').fill(admin.email)
  await page.getByLabel('گذرواژه').fill('fictional-test-password')
  await page.getByRole('button', { name: 'ورود امن' }).click()

  await expect(page.getByRole('heading', { name: 'خلاصه وضعیت' })).toBeVisible()
  await expect(page.locator('.kpi-card').first()).toContainText('۳')
  await expect(page.locator('.kpi-card').filter({ hasText: 'متقاضیان اشتراک پولی' })).toContainText('۲')
  await expect(page.locator('.kpi-card').filter({ hasText: 'اشتراک شخصی نیازمند تأمین شرکت' })).toContainText('۱')
  await expect(page.getByText('درصد متقاضیان اشتراک پولی: ۱۰۰٪ از ۲ مصاحبه تکمیل‌شده')).toBeVisible()
  await expect(page.getByText('قیمت نامشخص صفر فرض نشده')).toBeVisible()

  await page.getByRole('link', { name: 'تحلیل و گزارش' }).click()
  await expect(page.getByRole('heading', { name: 'تحلیل و گزارش' })).toBeVisible()
  await page.getByRole('button', { name: /وضعیت مصاحبه: همه/ }).click()
  await page.getByRole('option', { name: 'تکمیل‌شده' }).click()
  await page.getByLabel('از تاریخ').fill('2026-01-01')
  await page.getByRole('button', { name: 'اعمال فیلترها' }).click()
  await expect.poll(() => dashboardQueries.some((query) => {
    const filters = new URLSearchParams(query)
    return filters.get('status') === 'completed' && filters.get('date_from') === '2026-01-01'
  })).toBe(true)

  await page.getByRole('link', { name: 'کارکنان و مصاحبه‌ها' }).click()
  await expect(page.getByText('هنوز مصاحبه‌ای ثبت نشده است')).toBeVisible()
  const referenceRequestsBeforeWizard = referenceQueries.length
  await page.getByRole('link', { name: 'مصاحبه جدید' }).click()
  await expect(page.getByRole('heading', { name: 'مشخصات فردی' })).toBeVisible()
  await expect.poll(() => referenceQueries.length).toBe(referenceRequestsBeforeWizard)
  await page.getByRole('button', { name: /واحد سازمانی: انتخاب واحد/ }).click()
  await page.getByLabel('جستجوی واحد سازمانی').fill('آزمایشی')
  await page.getByRole('option', { name: 'واحد آزمایشی' }).click()
  await page.getByRole('button', { name: /عنوان شغلی: انتخاب عنوان/ }).click()
  await page.getByLabel('جستجوی عنوان شغلی').fill('تحلیل‌گر')
  await page.getByRole('option', { name: 'تحلیل‌گر آزمایشی' }).click()
  await page.setViewportSize({ width: 390, height: 844 })
  await expect.poll(() => page.locator('.sidebar').evaluate((element) => element.getBoundingClientRect().left)).toBeGreaterThanOrEqual(390)
  await page.getByRole('button', { name: 'بازکردن منو' }).click()
  await expect(page.locator('.sidebar')).toHaveClass(/sidebar-open/)
  await expect(page.locator('.sidebar')).toBeVisible()
  await page.locator('.sidebar').getByRole('button', { name: 'بستن منو' }).click()
  await expect(page.locator('.sidebar')).not.toHaveClass(/sidebar-open/)
  await expect(page.locator('.sidebar')).toBeHidden()
  await expect.poll(() => page.locator('.sidebar').evaluate((element) => element.getBoundingClientRect().left)).toBeGreaterThanOrEqual(390)
  const wizardLayout = await page.evaluate(() => {
    const card = document.querySelector<HTMLElement>('.wizard-card')!.getBoundingClientRect()
    const navigation = document.querySelector<HTMLElement>('.wizard-navigation')!.getBoundingClientRect()
    return {
      viewport: document.documentElement.clientWidth,
      content: document.documentElement.scrollWidth,
      viewportHeight: window.innerHeight,
      card: card.toJSON(),
      navigation: navigation.toJSON(),
    }
  })
  expect(wizardLayout.content).toBeLessThanOrEqual(wizardLayout.viewport)
  const verticalOverlap = Math.max(
    0,
    Math.min(wizardLayout.card.bottom, wizardLayout.navigation.bottom, wizardLayout.viewportHeight)
      - Math.max(wizardLayout.card.top, wizardLayout.navigation.top, 0),
  )
  expect(verticalOverlap).toBe(0)
  await expect(page.locator('.toast')).toHaveCount(0)
  await page.screenshot({ path: '../docs/screenshots/phase3-wizard-mobile.png', fullPage: true })
  await expect(page.getByRole('button', { name: /انتخاب سرویس.*اختیاری \/ بدون پاسخ/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /قابلیت و کاربرد.*اختیاری \/ بدون پاسخ/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /استفاده و اشتراک.*اختیاری \/ بدون پاسخ/ })).toBeVisible()

  await page.getByRole('button', { name: /انتخاب سرویس/ }).click()
  await expect(page.getByRole('heading', { name: 'سرویس‌های هوش مصنوعی' })).toBeVisible()
  await page.getByRole('button', { name: /سرویس آزمایشی/ }).click()
  await page.getByRole('button', { name: /استفاده و اشتراک/ }).click()
  await expect(page.getByRole('heading', { name: 'نوع استفاده و اشتراک' })).toBeVisible()

  const selects = page.locator('.subscription-grid .select-trigger')
  await selects.nth(0).click()
  const currentPlanStatusOption = page.getByRole('option', { name: 'انتخاب اشتراک' })
  await currentPlanStatusOption.scrollIntoViewIfNeeded()
  const optionIsPaintedOnTop = await currentPlanStatusOption.evaluate((option) => {
    const bounds = option.getBoundingClientRect()
    const hit = document.elementFromPoint(bounds.left + bounds.width / 2, bounds.top + bounds.height / 2)
    return hit === option || option.contains(hit)
  })
  expect(optionIsPaintedOnTop).toBe(true)
  await currentPlanStatusOption.click()
  await selects.nth(1).click()
  await page.getByRole('option', { name: /رایگان/ }).click()
  await expect(page.getByText('چه کسی هزینه اشتراک فعلی را می‌پردازد؟')).toHaveCount(0)
  await selects.nth(1).click()
  await page.getByRole('option', { name: /حرفه‌ای/ }).click()
  await expect(page.getByText('چه کسی هزینه اشتراک فعلی را می‌پردازد؟')).toBeVisible()
  await page.getByRole('radio', { name: 'خود کارمند' }).check()
  await expect(page.getByText('آیا کارمند درخواست دارد شرکت هزینه اشتراک فعلی را تقبل کند؟')).toBeVisible()
  await expect(page.getByRole('radio', { name: 'بله، تقبل هزینه را درخواست می‌کند' })).toBeVisible()

  expect(await page.evaluate(() => JSON.stringify(sessionStorage))).not.toContain('fictional-test-password')
})

test('theme preference switches and persists across reloads', async ({ page }) => {
  await installLocalMocks(page)
  await loginAsAdmin(page)

  await expect(page.locator('html')).not.toHaveClass(/dark/)
  await page.getByRole('button', { name: 'حالت تاریک' }).click()
  await expect(page.locator('html')).toHaveClass(/dark/)
  await expect.poll(() => page.evaluate(() => localStorage.getItem('theme'))).toBe('dark')

  await page.reload()
  await expect(page.getByRole('heading', { name: 'خلاصه وضعیت' })).toBeVisible()
  await expect(page.locator('html')).toHaveClass(/dark/)
  await page.getByRole('button', { name: 'حالت روشن' }).click()
  await expect(page.locator('html')).not.toHaveClass(/dark/)
  await expect.poll(() => page.evaluate(() => localStorage.getItem('theme'))).toBe('light')
})

test('admin pages fit mobile, tablet, and desktop viewports', async ({ page }) => {
  await installLocalMocks(page)
  await loginAsAdmin(page)
  const routes = ['/', '/employees', '/master-data', '/reports', '/data', '/settings']

  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 })
    for (const path of routes) {
      await page.goto(path)
      await expect(page.locator('.page-content')).toBeVisible()
      await page.waitForTimeout(100)
      const layout = await page.evaluate(() => ({
        viewport: document.documentElement.clientWidth,
        document: document.documentElement.scrollWidth,
        offenders: Array.from(document.querySelectorAll('body *')).map((element) => {
          const bounds = element.getBoundingClientRect()
          return {
            tag: element.tagName,
            className: element.getAttribute('class'),
            text: element.textContent?.trim().slice(0, 40),
            left: Math.round(bounds.left),
            right: Math.round(bounds.right),
            width: Math.round(bounds.width),
            scrollWidth: element.scrollWidth,
          }
        }).filter((element) => element.left < -1 || element.right > window.innerWidth + 1)
          .sort((a, b) => Math.max(b.right - window.innerWidth, -b.left) - Math.max(a.right - window.innerWidth, -a.left)).slice(0, 12),
      }))
      expect(layout.document, `${path} document overflow at ${width}px: ${JSON.stringify(layout.offenders)}`).toBeLessThanOrEqual(layout.viewport)
    }
  }
})

test('inactive master data remains visible in saved answers but cannot be selected again', async ({ page }) => {
  const employeeId = await installInactiveDataMocks(page)
  await loginAsAdmin(page)
  await page.goto(`/employees/${employeeId}/edit`)

  await page.getByRole('button', { name: /مشخصات فردی/ }).click()
  const selectors = page.locator('.searchable-select .select-trigger')
  await expect(selectors.nth(0)).toContainText('واحد آزمایشی · غیرفعال (پاسخ قبلی)')
  await selectors.nth(0).click()
  await expect(page.getByRole('option', { name: /واحد آزمایشی · غیرفعال/ })).toBeDisabled()
  await expect(page.getByRole('option', { name: 'واحد غیرفعال جدید' })).toHaveCount(0)
  await page.getByRole('button', { name: /انتخاب سرویس/ }).click()

  await expect(page.locator('.selected-chip')).toContainText('سرویس آزمایشی · غیرفعال (پاسخ قبلی)')
  await expect(page.getByRole('button', { name: /سرویس غیرفعال جدید/ })).toHaveCount(0)
  await page.getByRole('button', { name: /قابلیت و کاربرد/ }).click()
  await page.locator('.answer-card-heading:not(.static)').click()
  const preservedFeatures = page.getByRole('checkbox', { name: /قابلیت غیرفعال قدیمی/ })
  await expect(preservedFeatures).toHaveCount(2)
  await expect(preservedFeatures.nth(0)).toBeChecked()
  await expect(preservedFeatures.nth(1)).toBeChecked()
  await expect(page.getByRole('checkbox', { name: /قابلیت غیرفعال جدید/ })).toHaveCount(0)
  const preservedPurposes = page.getByRole('checkbox', { name: /کاربرد غیرفعال قدیمی/ })
  await expect(preservedPurposes).toHaveCount(2)
  await expect(preservedPurposes.nth(0)).toBeChecked()
  await expect(preservedPurposes.nth(1)).toBeChecked()
  await expect(page.getByRole('checkbox', { name: /کاربرد غیرفعال جدید/ })).toHaveCount(0)

  await page.getByRole('button', { name: /استفاده و اشتراک/ }).click()
  const planSelects = page.locator('.subscription-grid .select-trigger')
  const currentPlan = planSelects.nth(1)
  const requestedPlan = planSelects.nth(3)
  await currentPlan.click()
  await expect(page.getByRole('option', { name: /حرفه‌ای.*غیرفعال/ })).toBeDisabled()
  await expect(page.getByRole('option', { name: /طرح غیرفعال جدید/ })).toHaveCount(0)
  await requestedPlan.click()
  await expect(page.getByRole('option', { name: /حرفه‌ای.*غیرفعال/ })).toBeDisabled()
  await expect(page.getByRole('option', { name: /طرح غیرفعال جدید/ })).toHaveCount(0)
  await expect(page.getByRole('radio', { name: 'خود کارمند' })).toBeChecked()
  await expect(page.getByRole('radio', { name: 'بله، تقبل هزینه را درخواست می‌کند' })).toBeChecked()
})

test('wizard quick-add creates and immediately selects all inline master data types', async ({ page }) => {
  const state = await installCrudMocks(page)
  await loginAsAdmin(page)
  await page.getByRole('link', { name: 'کارکنان و مصاحبه‌ها' }).click()
  await page.getByRole('link', { name: 'مصاحبه جدید' }).click()
  await page.getByLabel('نام و نام خانوادگی').fill('کارمند آزمایشی افزودن درجا')
  await page.getByRole('button', { name: 'ذخیره پیش‌نویس در سامانه' }).click()
  await expect(page).toHaveURL(new RegExp(`/employees/${state.employeeId}/edit`))

  await page.getByRole('button', { name: 'افزودن واحد' }).click()
  let dialog = page.getByRole('dialog')
  await dialog.getByLabel('نام واحد').fill('واحد افزوده از فرم')
  await dialog.getByRole('button', { name: 'ذخیره و انتخاب' }).click()
  const departmentSelect = page.locator('.searchable-select .select-trigger').nth(0)
  await expect(departmentSelect).toContainText('واحد افزوده از فرم')
  await departmentSelect.click()
  await page.getByPlaceholder('جستجو…').fill('واحد افزوده از فرم')
  await page.getByRole('option', { name: 'واحد افزوده از فرم' }).click()
  await expect(departmentSelect).toContainText('واحد افزوده از فرم')

  await page.getByRole('button', { name: 'افزودن عنوان' }).click()
  dialog = page.getByRole('dialog')
  await dialog.getByLabel('عنوان شغلی').fill('عنوان افزوده از فرم')
  await dialog.getByRole('button', { name: 'ذخیره و انتخاب' }).click()
  await expect(page.locator('.searchable-select .select-trigger').nth(1)).toContainText('عنوان افزوده از فرم')

  await page.getByRole('button', { name: /انتخاب سرویس/ }).click()
  await page.getByRole('button', { name: 'سرویس جدید' }).click()
  dialog = page.getByRole('dialog')
  await dialog.getByLabel('نام فارسی').fill('سرویس افزوده از فرم')
  await dialog.getByLabel('نام انگلیسی').fill('Inline Service')
  await dialog.getByLabel('شناسه انگلیسی').fill('inline-service')
  await dialog.getByRole('button', { name: /دسته‌بندی سرویس جدید/ }).click()
  await dialog.getByRole('option', { name: 'دسته آزمایشی' }).click()
  await dialog.getByRole('button', { name: 'ذخیره و انتخاب' }).click()
  await expect(page.locator('.selected-chip')).toContainText('سرویس افزوده از فرم')

  await page.getByRole('button', { name: /قابلیت و کاربرد/ }).click()
  await page.getByRole('radio', { name: 'قابلیت‌های مشخص' }).nth(0).check()
  await page.getByRole('radio', { name: 'قابلیت‌های مشخص' }).nth(1).check()
  await page.getByRole('button', { name: 'قابلیت جدید' }).first().click()
  dialog = page.getByRole('dialog')
  await dialog.getByLabel('نام فارسی').fill('قابلیت افزوده از فرم')
  await dialog.getByRole('button', { name: 'ذخیره و انتخاب' }).click()
  const createdFeature = page.getByRole('checkbox', { name: 'قابلیت افزوده از فرم' })
  await expect(createdFeature).toHaveCount(2)
  await expect(createdFeature.nth(0)).toBeChecked()
  await expect(createdFeature.nth(1)).not.toBeChecked()
  await createdFeature.nth(1).check()
  await expect(createdFeature.nth(1)).toBeChecked()

  await page.getByRole('button', { name: 'کاربرد جدید' }).first().click()
  dialog = page.getByRole('dialog')
  await dialog.getByLabel('نام فارسی').fill('کاربرد افزوده از فرم')
  await dialog.getByRole('button', { name: 'ذخیره و انتخاب' }).click()
  const createdPurpose = page.getByRole('checkbox', { name: 'کاربرد افزوده از فرم' })
  await expect(createdPurpose).toHaveCount(2)
  await expect(createdPurpose.nth(0)).toBeChecked()
  await expect(createdPurpose.nth(1)).not.toBeChecked()
  expect(state.createdMasterResources).toEqual(['departments', 'job-titles', 'services', 'features', 'purposes'])
})

test('optional survey can finalize with only a name and a selected service', async ({ page }) => {
  const state = await installCrudMocks(page)
  await loginAsAdmin(page)
  await page.getByRole('link', { name: 'کارکنان و مصاحبه‌ها' }).click()
  await page.getByRole('link', { name: 'مصاحبه جدید' }).click()
  await page.getByLabel('نام و نام خانوادگی').fill('کارمند پاسخ اختیاری')
  await page.getByRole('button', { name: /انتخاب سرویس/ }).click()
  await page.getByRole('button', { name: /سرویس آزمایشی/ }).click()
  await page.getByRole('button', { name: /بازبینی/ }).click()
  expect(state.saveRequests).toBe(0)
  const saveRequest = page.waitForRequest((request) => request.method() === 'PUT' && request.url().endsWith('/interview'))
  await page.getByRole('button', { name: 'ثبت نهایی مصاحبه' }).click()
  await expect.poll(() => state.interview?.status).toBe('completed')
  expect(state.interview?.confirmed_no_ai_need).toBe(false)
  const answers = (await saveRequest).postDataJSON().services as Array<Record<string, unknown>>
  expect(answers[0].usage_type).toBeNull()
  expect(answers[0].future_need_status).toBeNull()
})

test('mocked employee CRUD edits a completed interview, recreates it, and confirms deletion', async ({ page }) => {
  const state = await installCrudMocks(page)
  await loginAsAdmin(page)

  await page.getByRole('link', { name: 'کارکنان و مصاحبه‌ها' }).click()
  await page.getByRole('link', { name: 'مصاحبه جدید' }).click()
  await page.getByLabel('نام و نام خانوادگی').fill('کارمند آزمایشی')

  await expect(page.locator('.save-status')).toContainText('روی این دستگاه ذخیره شد')
  await expect.poll(() => state.employee).toBeNull()
  expect(state.saveRequests).toBe(0)
  await page.getByRole('button', { name: 'ذخیره پیش‌نویس در سامانه' }).click()
  await expect(page).toHaveURL(new RegExp(`/employees/${state.employeeId}/edit`))
  await expect.poll(() => state.employee?.full_name).toBe('کارمند آزمایشی')
  await expect.poll(() => state.interview?.status).toBe('draft')
  await expect(page.locator('.save-status')).toContainText('روی سرور همگام شد')
  expect(state.saveRequests).toBe(2)
  await expect.poll(() => page.evaluate(() => Object.keys(sessionStorage).filter((key) => key.startsWith('ai-needs-pending:')))).toEqual([])

  await page.getByLabel('نام و نام خانوادگی').fill('کارمند ویرایش‌شده')
  await expect.poll(() => state.employee?.full_name).toBe('کارمند آزمایشی')
  expect(state.saveRequests).toBe(2)
  await page.getByRole('button', { name: 'ذخیره پیش‌نویس در سامانه' }).click()
  await expect.poll(() => state.employee?.full_name).toBe('کارمند ویرایش‌شده')
  await expect(page.locator('.save-status')).toContainText('روی سرور همگام شد')
  expect(state.saveRequests).toBe(3)
  await expect.poll(() => page.evaluate(() => Object.keys(sessionStorage).filter((key) => key.startsWith('ai-needs-pending:')))).toEqual([])

  await page.getByRole('button', { name: /انتخاب سرویس/ }).click()
  await page.getByRole('checkbox', { name: /این کارمند در حال حاضر از هیچ سرویس/ }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'ثبت عدم استفاده و نیاز' }).click()
  await page.getByRole('button', { name: /قابلیت و کاربرد/ }).click()
  await page.getByRole('button', { name: /استفاده و اشتراک/ }).click()
  await page.getByRole('button', { name: /بازبینی/ }).click()
  await page.getByRole('button', { name: 'ثبت نهایی مصاحبه' }).click()
  await expect.poll(() => state.interview?.status).toBe('completed')
  await expect.poll(() => page.evaluate(() => Object.keys(sessionStorage).filter((key) => key.startsWith('ai-needs-pending:')))).toEqual([])

  await page.getByRole('link', { name: 'کارکنان و مصاحبه‌ها' }).click()
  let employeeRow = page.locator('.employee-row').filter({ hasText: 'کارمند ویرایش‌شده' })
  await expect(employeeRow).toContainText('تکمیل‌شده')
  await employeeRow.getByRole('link', { name: 'ویرایش مصاحبه' }).click()
  await expect(page.getByRole('heading', { name: 'بازبینی و ثبت نهایی' })).toBeVisible()
  const saveRequestsBeforeCompletedEdit = state.saveRequests
  await page.getByRole('button', { name: /مشخصات فردی/ }).click()
  await page.getByLabel('نام و نام خانوادگی').fill('کارمند تکمیل‌شده و ویرایش‌شده')
  await expect.poll(() => state.employee?.full_name).toBe('کارمند ویرایش‌شده')
  await page.getByRole('button', { name: /بازبینی/ }).click()
  await page.getByRole('button', { name: 'ثبت نهایی مصاحبه' }).click()
  await expect.poll(() => state.employee?.full_name).toBe('کارمند تکمیل‌شده و ویرایش‌شده')
  await expect.poll(() => state.saveRequests).toBe(saveRequestsBeforeCompletedEdit + 1)
  await expect.poll(() => state.interview?.status).toBe('completed')
  await expect.poll(() => page.evaluate(() => Object.keys(sessionStorage).filter((key) => key.startsWith('ai-needs-pending:')))).toEqual([])

  await page.getByRole('link', { name: 'کارکنان و مصاحبه‌ها' }).click()
  employeeRow = page.locator('.employee-row').filter({ hasText: 'کارمند تکمیل‌شده و ویرایش‌شده' })
  await expect(employeeRow).toContainText('تکمیل‌شده')
  await employeeRow.getByRole('button', { name: 'حذف مصاحبه کارمند تکمیل‌شده و ویرایش‌شده' }).click()
  let dialog = page.getByRole('alertdialog')
  await expect(dialog).toContainText('پرونده کارمند باقی می‌ماند')
  await dialog.getByRole('button', { name: 'انصراف' }).click()
  await expect(employeeRow).toContainText('تکمیل‌شده')

  await employeeRow.getByRole('button', { name: 'حذف مصاحبه کارمند تکمیل‌شده و ویرایش‌شده' }).click()
  dialog = page.getByRole('alertdialog')
  await dialog.getByRole('button', { name: 'حذف مصاحبه و پاسخ‌ها' }).click()
  await expect(employeeRow).toContainText('بدون مصاحبه')
  await expect.poll(() => state.employee?.id).toBe(state.employeeId)
  await expect.poll(() => state.interview).toBeNull()

  await employeeRow.getByRole('button', { name: 'ایجاد مصاحبه' }).click()
  await expect(page).toHaveURL(new RegExp(`/employees/${state.employeeId}/edit`))
  await expect(page.getByLabel('نام و نام خانوادگی')).toHaveValue('کارمند تکمیل‌شده و ویرایش‌شده')
  await expect.poll(() => state.interview?.status).toBe('draft')

  await page.getByRole('link', { name: 'کارکنان و مصاحبه‌ها' }).click()
  employeeRow = page.locator('.employee-row').filter({ hasText: 'کارمند تکمیل‌شده و ویرایش‌شده' })
  await employeeRow.getByRole('button', { name: 'حذف کارمند تکمیل‌شده و ویرایش‌شده' }).click()
  dialog = page.getByRole('alertdialog')
  await expect(dialog).toContainText('مصاحبه و پاسخ‌های وابسته')
  await dialog.getByRole('button', { name: 'حذف کارمند و پاسخ‌ها' }).click()
  await expect(page.getByText('هنوز مصاحبه‌ای ثبت نشده است')).toBeVisible()
  expect(state.employee).toBeNull()
  expect(state.interview).toBeNull()
})

test('wizard keeps edits local and sends one batch only after an explicit sync', async ({ page }) => {
  const state = await installCrudMocks(page, true)
  await loginAsAdmin(page)
  await page.goto(`/employees/${state.employeeId}/edit`)
  await expect(page.getByLabel('نام و نام خانوادگی')).toHaveValue('کارمند از قبل ثبت‌شده')

  await page.context().setOffline(true)
  await page.getByLabel('نام و نام خانوادگی').fill('ذخیره‌شده پس از اتصال')
  await expect.poll(() => page.evaluate(() => Object.keys(sessionStorage).filter((key) => key.startsWith('ai-needs-pending:')))).toHaveLength(1)
  await expect(page.locator('.save-status')).toContainText('آفلاین')
  await expect.poll(() => state.employee?.full_name).toBe('کارمند از قبل ثبت‌شده')
  expect(state.saveRequests).toBe(0)

  await page.context().setOffline(false)
  await expect(page.locator('.save-status')).toContainText('روی این دستگاه ذخیره شد')
  await expect.poll(() => state.employee?.full_name).toBe('کارمند از قبل ثبت‌شده')
  expect(state.saveRequests).toBe(0)
  await page.getByRole('button', { name: 'ذخیره پیش‌نویس در سامانه' }).click()
  await expect.poll(() => state.employee?.full_name).toBe('ذخیره‌شده پس از اتصال')
  await expect(page.locator('.save-status')).toContainText('روی سرور همگام شد')
  expect(state.saveRequests).toBe(1)
  await expect.poll(() => page.evaluate(() => Object.keys(sessionStorage).filter((key) => key.startsWith('ai-needs-pending:')))).toEqual([])
})

test('mocked multi-device save conflicts require a choice before local changes replace the server version', async ({ page }) => {
  const state = await installCrudMocks(page, true)
  state.conflictNextSave = true
  await loginAsAdmin(page)
  await page.goto(`/employees/${state.employeeId}/edit`)
  await expect(page.getByLabel('نام و نام خانوادگی')).toHaveValue('کارمند از قبل ثبت‌شده')
  await page.getByLabel('نام و نام خانوادگی').fill('پاسخ محلی کارمند')
  await expect(page.getByRole('alertdialog')).toHaveCount(0)
  await page.getByRole('button', { name: 'ذخیره پیش‌نویس در سامانه' }).click()

  const conflictDialog = page.getByRole('alertdialog')
  await expect(conflictDialog).toContainText('نسخه سرور از زمان همگام‌سازی محلی تغییر کرده است')
  await expect.poll(() => state.employee?.full_name).toBe('تغییر همزمان دستگاه دیگر')
  await conflictDialog.getByRole('button', { name: 'جایگزینی با نسخه همین دستگاه' }).click()

  await expect.poll(() => state.employee?.full_name).toBe('پاسخ محلی کارمند')
  await expect(page.locator('.save-status')).toContainText('روی سرور همگام شد')
  await expect.poll(() => page.evaluate(() => Object.keys(sessionStorage).filter((key) => key.startsWith('ai-needs-pending:')))).toEqual([])
})

test('mocked master data can add, edit, deactivate, and reactivate an AI service', async ({ page }) => {
  const state = await installMasterDataMocks(page)
  await loginAsAdmin(page)
  await page.getByRole('link', { name: 'سرویس‌ها و اطلاعات پایه' }).click()
  await expect(page.getByRole('tab', { name: 'سرویس‌ها' })).toHaveAttribute('aria-selected', 'true')

  await page.getByRole('button', { name: 'افزودن سرویس‌ها' }).click()
  const addDialog = page.getByRole('dialog')
  await addDialog.getByLabel('شناسه انگلیسی').fill('local-demo')
  await addDialog.getByRole('button', { name: /دسته‌بندی: انتخاب کنید/ }).click()
  await addDialog.getByRole('option', { name: 'دسته آزمایشی' }).click()
  await addDialog.getByLabel('نام فارسی').fill('سرویس تازه')
  await addDialog.getByLabel('نام انگلیسی').fill('Local Demo')
  await addDialog.getByRole('button', { name: 'ذخیره' }).click()

  let serviceRow = page.locator('.master-row').filter({ hasText: 'سرویس تازه' })
  await expect(serviceRow).toBeVisible()
  expect(state.services.some((service) => service.name_fa === 'سرویس تازه')).toBe(true)

  await serviceRow.getByRole('button', { name: 'ویرایش سرویس تازه' }).click()
  const editDialog = page.getByRole('dialog')
  await editDialog.getByLabel('نام فارسی').fill('سرویس ویرایش‌شده')
  await editDialog.getByRole('button', { name: 'ذخیره' }).click()
  serviceRow = page.locator('.master-row').filter({ hasText: 'سرویس ویرایش‌شده' })
  await expect(serviceRow).toBeVisible()

  await serviceRow.getByRole('button', { name: 'غیرفعال‌سازی سرویس ویرایش‌شده' }).click()
  const deactivateDialog = page.getByRole('alertdialog')
  await expect(deactivateDialog).toContainText('پاسخ‌های ثبت‌شده قبلی')
  await deactivateDialog.getByRole('button', { name: 'غیرفعال‌کردن گزینه' }).click()
  await expect(serviceRow).toContainText('غیرفعال · پاسخ‌های قبلی حفظ شده‌اند')
  expect(state.services.find((service) => service.name_fa === 'سرویس ویرایش‌شده')?.is_active).toBe(false)

  await serviceRow.getByRole('button', { name: 'فعال‌سازی سرویس ویرایش‌شده' }).click()
  await expect(serviceRow).not.toContainText('غیرفعال')
  expect(state.services.find((service) => service.name_fa === 'سرویس ویرایش‌شده')?.is_active).toBe(true)
})

test('mocked Excel and JSON exports download files; full JSON restore validates and requires confirmation', async ({ page }) => {
  const state = await installDataManagementMocks(page)
  await loginAsAdmin(page)
  await page.getByRole('link', { name: 'Excel و پشتیبان' }).click()
  await expect(page.getByRole('heading', { name: 'Excel و پشتیبان‌گیری' })).toBeVisible()

  const fullExcelPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'دریافت Excel کامل' }).click()
  const fullExcel = await fullExcelPromise
  expect(fullExcel.suggestedFilename()).toMatch(/گزارش-نیازسنجی-.*\.xlsx/)
  const fullExcelPath = await fullExcel.path()
  expect((await readFile(fullExcelPath!)).subarray(0, 4)).toEqual(Buffer.from([0x50, 0x4b, 0x03, 0x04]))
  expect(state.employee.length).toBe(1)

  await page.getByRole('button', { name: /کارمند برای Excel: یک کارمند انتخاب کنید/ }).click()
  await page.getByRole('option', { name: state.employee[0].full_name }).click()
  const employeeExcelPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'خروجی تک‌کارمند' }).click()
  const employeeExcel = await employeeExcelPromise
  expect(employeeExcel.suggestedFilename()).toMatch(/گزارش-نیازسنجی-کارمند-.*\.xlsx/)
  expect(state.excelRequests.at(-1)).toBe(state.employee[0].id)

  const jsonPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'دریافت پشتیبان JSON' }).click()
  const jsonBackup = await jsonPromise
  expect(jsonBackup.suggestedFilename()).toMatch(/ai-needs-backup-.*\.json/)
  const backupPath = await jsonBackup.path()
  const exportedBackup = JSON.parse(await readFile(backupPath!, 'utf8')) as { schema_version: number; employees: unknown[] }
  expect(exportedBackup.schema_version).toBe(1)
  expect(exportedBackup.employees).toHaveLength(1)
  expect(state.employee).toHaveLength(1)

  const fixture = { schema_version: 1, generated_at: '2026-12-08T10:00:00Z', employees: [{ id: 'fictional' }], tables: {} }
  await page.locator('input[type="file"]').setInputFiles({
    name: 'test-backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(fixture)),
  })
  await expect(page.getByText('ساختار فایل معتبر است')).toBeVisible()
  const restoreButton = page.getByRole('button', { name: 'آغاز بازیابی کامل' })
  await restoreButton.click()
  const restoreDialog = page.getByRole('alertdialog')
  const confirmRestore = restoreDialog.getByRole('button', { name: 'جایگزینی کامل داده‌ها' })
  await expect(confirmRestore).toBeDisabled()
  await restoreDialog.getByLabel(/عبارت RESTORE را وارد کنید/).fill('RESTORE')
  await expect(confirmRestore).toBeEnabled()
  await confirmRestore.click()
  await expect.poll(() => state.restoreRequests).toBe(1)
  await expect(page.getByText('بازیابی کامل شد؛ داده‌های برنامه با پشتیبان جایگزین شدند.')).toBeVisible()
})

async function loginAsAdmin(page: Page) {
  await page.goto('/login')
  await page.getByLabel('ایمیل مدیر').fill(admin.email)
  await page.getByLabel('گذرواژه').fill('fictional-test-password')
  await page.getByRole('button', { name: 'ورود امن' }).click()
  await expect(page.getByRole('heading', { name: 'خلاصه وضعیت' })).toBeVisible()
}

async function installInactiveDataMocks(page: Page) {
  const employeeId = '50000000-0000-0000-0000-000000000001'
  const interviewId = '60000000-0000-0000-0000-000000000001'
  const now = '2026-12-08T10:00:00.000Z'
  const referenceData = {
    ...refs,
    departments: [
      { ...refs.departments[0], is_active: false },
      { id: 'dept-inactive-unused', name: 'واحد غیرفعال جدید', is_active: false },
    ],
    job_titles: [
      { ...refs.job_titles[0], is_active: false },
      { id: 'job-inactive-unused', name: 'عنوان غیرفعال جدید', is_active: false },
    ],
    categories: refs.categories.map((row) => ({ ...row, is_active: false })),
    services: [
      { ...refs.services[0], is_active: false },
      { ...refs.services[0], id: 'service-inactive-unused', name_fa: 'سرویس غیرفعال جدید', is_active: false },
    ],
    features: [
      { id: 'feature-old', service_id: 'service-1', name_fa: 'قابلیت غیرفعال قدیمی', is_active: false },
      { id: 'feature-unused', service_id: 'service-1', name_fa: 'قابلیت غیرفعال جدید', is_active: false },
    ],
    purposes: [
      { id: 'purpose-old', name_fa: 'کاربرد غیرفعال قدیمی', is_active: false },
      { id: 'purpose-unused', name_fa: 'کاربرد غیرفعال جدید', is_active: false },
    ],
    plans: [
      ...refs.plans.map((plan) => plan.id === 'plan-paid' ? { ...plan, is_active: false } : plan),
      { id: 'plan-inactive-unused', service_id: 'service-1', name_fa: 'طرح غیرفعال جدید', plan_type: 'paid', is_active: false },
    ],
  }
  const employee = {
    id: employeeId,
    full_name: 'کارمند با پاسخ پیشین',
    department_id: 'dept-1',
    job_title_id: 'job-1',
    created_at: now,
    updated_at: now,
  }
  const interview = {
    id: interviewId,
    employee_id: employeeId,
    status: 'completed',
    version: 3,
    confirmed_no_ai_need: false,
    created_at: now,
    updated_at: now,
    completed_at: now,
    interview_ai_services: [{
      service_id: 'service-1',
      usage_type: 'work_only',
      future_need_status: 'needed',
      current_feature_status: 'specific',
      future_feature_status: 'specific',
      current_plan_status: 'selected_plan',
      current_plan_id: 'plan-paid',
      current_plan_payer: 'employee',
      company_funding_request: 'requested',
      requested_plan_status: 'selected_plan',
      requested_plan_id: 'plan-paid',
      interview_service_features: [
        { feature_id: 'feature-old', intent: 'used' },
        { feature_id: 'feature-old', intent: 'needed' },
      ],
      interview_service_purposes: [
        { purpose_id: 'purpose-old', intent: 'used' },
        { purpose_id: 'purpose-old', intent: 'needed' },
      ],
    }],
  }

  await installFakeAuth(page)
  await page.route('**/api/**', async (route: Route) => {
    const { pathname } = new URL(route.request().url())
    if (pathname === '/api/auth/me') return fulfill(route, admin)
    if (pathname === '/api/settings') return fulfill(route, { settings: { application: { application_name: 'آزمایش سامانه', organization_name: 'شرکت فرضی' } } })
    if (pathname === '/api/reference') return fulfill(route, referenceData)
    if (pathname === '/api/dashboard') return fulfill(route, dashboard)
    if (pathname === `/api/employees/${employeeId}`) return fulfill(route, employee)
    if (pathname === `/api/employees/${employeeId}/interview`) return fulfill(route, interview)
    return fulfill(route, { detail: `No local mock for ${pathname}` }, 404)
  })
  return employeeId
}

async function installCrudMocks(page: Page, withExistingEmployee = false) {
  const employeeId = '20000000-0000-0000-0000-000000000001'
  const interviewId = '30000000-0000-0000-0000-000000000001'
  const now = '2026-12-08T10:00:00.000Z'
  const referenceData: Record<string, Array<Record<string, unknown>>> = {
    departments: refs.departments.map((row) => ({ ...row })),
    job_titles: refs.job_titles.map((row) => ({ ...row })),
    categories: refs.categories.map((row) => ({ ...row })),
    services: refs.services.map((row) => ({ ...row })),
    features: refs.features.map((row) => ({ ...row })),
    purposes: refs.purposes.map((row) => ({ ...row })),
    plans: refs.plans.map((row) => ({ ...row })),
  }
  const state: {
    employeeId: string
    employee: Record<string, unknown> | null
    interview: Record<string, unknown> | null
    conflictNextSave: boolean
    failNextSave: boolean
    saveRequests: number
    createdMasterResources: string[]
  } = { employeeId, employee: null, interview: null, conflictNextSave: false, failNextSave: false, saveRequests: 0, createdMasterResources: [] }
  if (withExistingEmployee) {
    state.interview = { id: interviewId, employee_id: employeeId, status: 'draft', version: 2, confirmed_no_ai_need: false, created_at: now, updated_at: now, completed_at: null, interview_ai_services: [] }
    state.employee = { id: employeeId, full_name: 'کارمند از قبل ثبت‌شده', department_id: null, job_title_id: null, created_at: now, updated_at: now, interview: state.interview }
  }

  await page.route('https://e2e-demo.supabase.co/**', async (route) => {
    const url = new URL(route.request().url())
    if (url.pathname === '/auth/v1/token' && url.searchParams.get('grant_type') === 'password') {
      await route.fulfill({ status: 200, json: fakeAuthSession() })
      return
    }
    if (url.pathname === '/auth/v1/logout') {
      await route.fulfill({ status: 204, body: '' })
      return
    }
    await route.fulfill({ status: 404, json: { message: 'No local mock for this request' } })
  })

  await page.route('**/api/**', async (route: Route) => {
    const request = route.request()
    const { pathname, searchParams } = new URL(request.url())
    const method = request.method()
    if (pathname === '/api/auth/me') return fulfill(route, admin)
    if (pathname === '/api/settings') return fulfill(route, { settings: { application: { application_name: 'آزمایش سامانه', organization_name: 'شرکت فرضی' } } })
    if (pathname === '/api/reference') return fulfill(route, referenceData)
    if (pathname === '/api/dashboard') return fulfill(route, dashboard)
    if (pathname.startsWith('/api/master/') && method === 'POST') {
      const resource = pathname.slice('/api/master/'.length)
      const collectionKey = resource === 'job-titles' ? 'job_titles' : resource
      const collection = referenceData[collectionKey]
      if (!collection) return fulfill(route, { detail: 'Master resource not found' }, 404)
      const payload = request.postDataJSON() as Record<string, unknown>
      const id = `master-${resource}-${collection.length + 1}`
      collection.push({ id, ...payload, is_active: true })
      state.createdMasterResources.push(resource)
      return fulfill(route, { id }, 201)
    }
    if (pathname === '/api/employees' && method === 'GET') {
      const items = state.employee ? [state.employee] : []
      return fulfill(route, { items, count: items.length, limit: 50, offset: Number(searchParams.get('offset') ?? 0) })
    }
    if (pathname === '/api/employees' && method === 'POST') {
      state.saveRequests += 1
      const employee = request.postDataJSON() as Record<string, unknown>
      state.employee = { id: employeeId, ...employee, created_at: now, updated_at: now }
      state.interview = { id: interviewId, employee_id: employeeId, status: 'draft', version: 1, confirmed_no_ai_need: false, created_at: now, updated_at: now, completed_at: null, interview_ai_services: [] }
      state.employee.interview = state.interview
      return fulfill(route, { id: employeeId, interview: { version: 1 } }, 201)
    }
    if (pathname === `/api/employees/${employeeId}` && method === 'GET' && state.employee) return fulfill(route, state.employee)
    if (pathname === `/api/employees/${employeeId}/interview` && method === 'GET' && state.interview) return fulfill(route, state.interview)
    if (pathname === `/api/employees/${employeeId}/interview` && method === 'PUT' && state.employee && state.interview) {
      state.saveRequests += 1
      if (state.conflictNextSave) {
        state.conflictNextSave = false
        state.interview = { ...state.interview, version: Number(state.interview.version) + 1, updated_at: now }
        state.employee = { ...state.employee, full_name: 'تغییر همزمان دستگاه دیگر', updated_at: now, interview: state.interview }
        return fulfill(route, { detail: 'مصاحبه روی دستگاه دیگری تغییر کرده است؛ اطلاعات را تازه کنید' }, 409)
      }
      if (state.failNextSave) {
        state.failNextSave = false
        await route.abort('failed')
        return
      }
      const payload = request.postDataJSON() as { employee: Record<string, unknown>; status: string; confirmed_no_ai_need: boolean }
      state.employee = { ...state.employee, ...payload.employee, updated_at: now }
      state.interview = { ...state.interview, status: payload.status, version: Number(state.interview.version) + 1, confirmed_no_ai_need: payload.confirmed_no_ai_need, updated_at: now }
      state.employee.interview = state.interview
      return fulfill(route, { version: state.interview.version, status: state.interview.status })
    }
    if (pathname === `/api/employees/${employeeId}/interview` && method === 'DELETE' && state.employee && state.interview) {
      state.interview = null
      state.employee.interview = null
      return fulfill(route, { deleted: true })
    }
    if (pathname === `/api/employees/${employeeId}/interview` && method === 'POST' && state.employee && !state.interview) {
      state.interview = { id: interviewId, employee_id: employeeId, status: 'draft', version: 1, confirmed_no_ai_need: false, created_at: now, updated_at: now, completed_at: null, interview_ai_services: [] }
      state.employee.interview = state.interview
      return fulfill(route, state.interview, 201)
    }
    if (pathname === `/api/employees/${employeeId}` && method === 'DELETE' && state.employee) {
      state.employee = null
      state.interview = null
      return fulfill(route, { deleted: true })
    }
    return fulfill(route, { detail: `No local mock for ${method} ${pathname}` }, 404)
  })

  return state
}

async function installMasterDataMocks(page: Page) {
  const serviceId = 'service-2'
  const services: Array<Record<string, unknown>> = refs.services.map((service) => ({ ...service }))
  const referenceData = { ...refs, services }
  const state = { services }

  await installFakeAuth(page)
  await page.route('**/api/**', async (route: Route) => {
    const request = route.request()
    const { pathname } = new URL(request.url())
    const method = request.method()
    if (pathname === '/api/auth/me') return fulfill(route, admin)
    if (pathname === '/api/settings') return fulfill(route, { settings: { application: { application_name: 'آزمایش سامانه', organization_name: 'شرکت فرضی' } } })
    if (pathname === '/api/reference') return fulfill(route, referenceData)
    if (pathname === '/api/dashboard') return fulfill(route, dashboard)
    if (pathname === '/api/master/services' && method === 'POST') {
      const payload = request.postDataJSON() as Record<string, unknown>
      services.push({ id: serviceId, ...payload, is_active: true })
      return fulfill(route, { id: serviceId }, 201)
    }
    if (pathname === `/api/master/services/${serviceId}` && method === 'PATCH') {
      const row = services.find((service) => service.id === serviceId)
      if (!row) return fulfill(route, { detail: 'Service not found' }, 404)
      Object.assign(row, request.postDataJSON())
      return fulfill(route, row)
    }
    if (pathname === `/api/master/services/${serviceId}` && method === 'DELETE') {
      const row = services.find((service) => service.id === serviceId)
      if (!row) return fulfill(route, { detail: 'Service not found' }, 404)
      row.is_active = false
      return fulfill(route, { deactivated: true })
    }
    return fulfill(route, { detail: `No local mock for ${method} ${pathname}` }, 404)
  })

  return state
}

async function installDataManagementMocks(page: Page) {
  const employee = [{
    id: '40000000-0000-0000-0000-000000000001',
    full_name: 'کارمند فرضی خروجی', department_id: null, job_title_id: null,
    created_at: '2026-12-01T10:00:00.000Z', updated_at: '2026-12-08T10:00:00.000Z',
  }]
  const excelRequests: Array<string | undefined> = []
  const state = { employee, excelRequests, restoreRequests: 0 }
  await installFakeAuth(page)
  await page.route('**/api/**', async (route: Route) => {
    const request = route.request()
    const { pathname, searchParams } = new URL(request.url())
    const method = request.method()
    if (pathname === '/api/auth/me') return fulfill(route, admin)
    if (pathname === '/api/settings') return fulfill(route, { settings: { application: { application_name: 'آزمایش سامانه', organization_name: 'شرکت فرضی' } } })
    if (pathname === '/api/dashboard') return fulfill(route, dashboard)
    if (pathname === '/api/employees' && method === 'GET') return fulfill(route, { items: employee, count: employee.length, limit: 200, offset: 0 })
    if (pathname === '/api/exports/excel' && method === 'GET') {
      excelRequests.push(searchParams.get('employee_id') ?? undefined)
      return route.fulfill({ status: 200, contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', body: Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]) })
    }
    if (pathname === '/api/backup/json' && method === 'GET') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ schema_version: 1, generated_at: '2026-12-08T10:00:00Z', employees: employee, tables: { employees: employee } }) })
    }
    if (pathname === '/api/backup/validate' && method === 'POST') {
      return fulfill(route, { valid: true, schema_version: 1, checksum: 'fictional-checksum', counts: { employees: 1 }, will_replace_all_data: true })
    }
    if (pathname === '/api/backup/restore' && method === 'POST') {
      state.restoreRequests += 1
      return fulfill(route, { restored: true })
    }
    return fulfill(route, { detail: `No local mock for ${method} ${pathname}` }, 404)
  })

  return state
}

async function installFakeAuth(page: Page) {
  await page.route('https://e2e-demo.supabase.co/**', async (route) => {
    const url = new URL(route.request().url())
    if (url.pathname === '/auth/v1/token' && url.searchParams.get('grant_type') === 'password') {
      await route.fulfill({ status: 200, json: fakeAuthSession() })
      return
    }
    if (url.pathname === '/auth/v1/logout') {
      await route.fulfill({ status: 204, body: '' })
      return
    }
    await route.fulfill({ status: 404, json: { message: 'No local mock for this request' } })
  })
}

async function installLocalMocks(page: Page) {
  const dashboardQueries: string[] = []
  const referenceQueries: number[] = []
  await page.route('https://e2e-demo.supabase.co/**', async (route) => {
    const url = new URL(route.request().url())
    if (url.pathname === '/auth/v1/token' && url.searchParams.get('grant_type') === 'password') {
      await route.fulfill({ status: 200, json: fakeAuthSession() })
      return
    }
    if (url.pathname === '/auth/v1/logout') {
      await route.fulfill({ status: 204, body: '' })
      return
    }
    await route.fulfill({ status: 404, json: { message: 'No local mock for this request' } })
  })

  await page.route('**/api/**', async (route: Route) => {
    const { pathname } = new URL(route.request().url())
    if (pathname === '/api/auth/me') return fulfill(route, admin)
    if (pathname === '/api/settings') return fulfill(route, { settings: { application: { application_name: 'آزمایش سامانه', organization_name: 'شرکت فرضی' } } })
    if (pathname === '/api/reference') {
      referenceQueries.push(Date.now())
      return fulfill(route, refs)
    }
    if (pathname === '/api/dashboard') {
      dashboardQueries.push(new URL(route.request().url()).searchParams.toString())
      return fulfill(route, dashboard)
    }
    if (pathname === '/api/employees' && route.request().method() === 'GET') return fulfill(route, { items: [], count: 0, limit: 50, offset: 0 })
    return fulfill(route, { detail: 'No local mock for this API request' }, 404)
  })

  return { dashboardQueries, referenceQueries }
}

async function fulfill(route: Route, body: unknown, status = 200) {
  await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
}

function fakeAuthSession() {
  return {
    access_token: 'fictional-e2e-access-token',
    token_type: 'bearer',
    expires_in: 3600,
    refresh_token: 'fictional-e2e-refresh-token',
    user: {
      id: admin.user_id,
      aud: 'authenticated',
      role: 'authenticated',
      email: admin.email,
      app_metadata: { provider: 'email', providers: ['email'] },
      user_metadata: {},
      created_at: '2026-01-01T00:00:00.000Z',
    },
  }
}
