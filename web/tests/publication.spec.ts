import { expect, type Page, test } from '@playwright/test'
import type { PublishedSummary, PublishRequest } from '../src/api/generated'

const operatorId = '8fd8fb09-7ad2-49fa-b946-f2586c70a9a5'
const endpoint = '**/api/admin/challenges'
const session = { operatorId, displayName: '林溪' }

async function fillEditor(page: Page) {
  await page.getByRole('button', { name: '新建普通题' }).click()
  const editor = page.getByRole('dialog')
  for (const [name, value] of Object.entries({
    title: '消失的时间戳', category: '取证分析', topic: '时间序列', summary: '还原缺失的时间。',
    body: '已知第一场于 10:00 开始，每隔十五分钟放映一次。', instructions: '写出第三场的开始时间。', answer: ' 10:30 ',
  })) {
    await editor.locator(`[name="${name}"]`).fill(value)
  }
  return editor
}

test('发布失败保留表单，重试使用同一编号，成功后仅显示摘要', async ({ page }) => {
  const ids: string[] = []
  let rows: PublishedSummary[] = []
  await page.route('**/api/admin/session', route => route.fulfill({ json: session }))
  await page.route('**/api/admin/antiforgery', route => route.fulfill({ json: { requestToken: 'test-only' } }))
  await page.route(endpoint, async route => {
    const request = route.request()
    if (request.method() === 'GET') return route.fulfill({ json: rows })
    expect(request.headers()['x-csrf-token']).toBe('test-only')
    const data: PublishRequest = request.postDataJSON()
    expect(data.answer).toBe(' 10:30 ')
    expect(data.ignoreCase).toBe(false)
    ids.push(data.id)
    if (ids.length === 1) return route.fulfill({ status: 503 })
    const { id, title, category, difficulty, points } = data
    const item = { id, title, category, difficulty, points, versionId: crypto.randomUUID(), publishedAt: '2027-01-02T12:17:00Z' }
    rows = [item]
    return route.fulfill({ status: 201, json: item })
  })
  await page.goto('/admin')
  await expect(page.getByRole('table')).toContainText('还没有发布题目')
  const editor = await fillEditor(page)
  const submit = editor.getByRole('button', { name: '确认发布' })
  await submit.click()
  await expect(editor.getByRole('alert')).toBeVisible()
  await expect(editor.locator('[name="answer"]')).toHaveValue(' 10:30 ')
  await submit.click()
  await expect(editor).toHaveCount(0)
  await expect(page.getByRole('table')).toContainText('消失的时间戳')
  expect(ids).toHaveLength(2)
  expect(ids[0]).toEqual(ids[1])
  expect(page.url()).not.toContain('10:30')
  await page.reload()
  await expect(page.getByRole('table')).toContainText('消失的时间戳')
  await expect(page.locator('body')).not.toContainText('10:30')
})

test('发布被拒绝后移除私人表单与列表，不重放写入', async ({ page }) => {
  let writes = 0
  await page.route('**/api/admin/session', route =>
    route.fulfill(writes ? { status: 403 } : { json: session }))
  await page.route('**/api/admin/antiforgery', route => route.fulfill({ json: { requestToken: 'test-only' } }))
  await page.route(endpoint, route => {
    if (route.request().method() === 'GET') return route.fulfill({ json: [] })
    writes++
    return route.fulfill({ status: 403 })
  })
  await page.goto('/admin')
  const editor = await fillEditor(page)
  await editor.getByRole('button', { name: '确认发布' }).click()
  await expect(page.getByRole('heading', { name: '暂无访问权限' })).toBeVisible()
  await expect(editor).toHaveCount(0)
  await expect(page.getByRole('table')).toHaveCount(0)
  await expect(page.locator('body')).not.toContainText(session.displayName)
  expect(writes).toBe(1)
})
