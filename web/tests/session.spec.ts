import { expect, test } from '@playwright/test'

const id = '130e73b2-7460-4e12-be8c-379badbe59b6'
const member = { userId: id, displayName: '林溪', canAdmin: false }
const operator = { operatorId: id, displayName: '林溪' }

test('公开页不读取身份，学员页面不加载管理模块', async ({ page }) => {
  const requests: string[] = []
  page.on('request', request => requests.push(new URL(request.url()).pathname))
  await page.route('**/api/account/session', route => route.fulfill({ json: member }))
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'SecLabX' })).toBeVisible()
  expect(requests.filter(url => url.startsWith('/api/'))).toHaveLength(0)
  await page.getByRole('link', { name: /账户中心/ }).click()
  await expect(page.getByRole('heading', { name: '账户中心' })).toBeFocused()
  await expect(page.getByText('林溪')).toBeVisible()
  await expect(page.getByRole('link', { name: /本站管理/ })).toHaveCount(0)
  expect(requests.some(url => url.startsWith('/assets/admin-') || url.startsWith('/api/admin/'))).toBe(false)
})

test('服务端独立拒绝管理访问，后退时重新读取学员资格', async ({ page }) => {
  let admin = true
  await page.route('**/api/account/session', route =>
    route.fulfill({ json: { ...member, canAdmin: admin } }))
  await page.route('**/api/admin/session', route => route.fulfill({ status: 403 }))
  await page.goto('/account')
  const link = page.getByRole('link', { name: /本站管理/ })
  await link.click()
  await expect(page.getByRole('heading', { name: '暂无访问权限' })).toBeVisible()
  await expect(page.locator('main')).not.toContainText(member.displayName)
  admin = false
  await page.goBack()
  await expect(page.getByText(member.displayName)).toBeVisible()
  await expect(link).toHaveCount(0)
})

test('直达管理页区分未登录、错误契约、故障与获准，恢复时复查', async ({ page }) => {
  await page.route('**/api/admin/challenges', route => route.fulfill({ json: [] }))
  const responses = [
    { status: 401 },
    { json: member },
    { json: { ...operator, operatorId: '' } },
    { status: 503 },
    { json: operator },
    { status: 403 },
  ]
  await page.route('**/api/admin/session', route =>
    route.fulfill(responses.shift() ?? { status: 403 }))
  await page.goto('/admin')
  await expect(page.getByRole('heading', { name: '尚未登录' })).toBeVisible()
  const retry = page.getByRole('button', { name: '重新检查' })
  for (let i = 0; i < 3; i++) {
    const response = page.waitForResponse('**/api/admin/session')
    await retry.click()
    await response
    await expect(page.getByRole('heading', { name: '暂时无法核验' })).toBeVisible()
    await expect(page.locator('main')).not.toContainText(member.displayName)
  }
  await retry.click()
  await expect(page.getByRole('heading', { name: '本站管理' })).toBeVisible()
  await expect(page.locator('main')).toContainText(operator.displayName)
  await page.goto('/')
  await page.goBack()
  await expect(page.getByRole('heading', { name: '暂无访问权限' })).toBeVisible()
  await expect(page.locator('main')).not.toContainText(operator.displayName)
})

test('停留在管理页时失去角色，复核失败即移除已显示内容', async ({ page }) => {
  await page.route('**/api/admin/challenges', route => route.fulfill({ json: [] }))
  await page.clock.install()
  let allowed = true
  await page.route('**/api/admin/session', route =>
    route.fulfill(allowed ? { json: operator } : { status: 403 }))
  await page.goto('/admin')
  await expect(page.locator('main')).toContainText(operator.displayName)
  allowed = false
  await page.clock.fastForward(31000)
  await expect(page.getByRole('heading', { name: '暂无访问权限' })).toBeVisible()
  await expect(page.locator('main')).not.toContainText(operator.displayName)
})
