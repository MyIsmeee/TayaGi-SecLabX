import type { PublishedSummary, PublishRequest, RequestVerification } from '../api/generated'
import { AccessError } from '../api/session'

const endpoint = '/api/admin/challenges'
const request = {
  credentials: 'same-origin',
  cache: 'no-store',
  redirect: 'error',
} as const

function checkAccess(response: Response) {
  if (response.status === 401 || response.status === 403) throw new AccessError(response.status)
}

// 只保留公开摘要字段，禁止向查询缓存写入发布请求或判分配置。
function summary(value: Partial<PublishedSummary>): PublishedSummary {
  const { id, versionId, title, category, difficulty, points, publishedAt } = value
  if (typeof id !== 'string' || typeof versionId !== 'string' || typeof title !== 'string' ||
    typeof category !== 'string' || typeof difficulty !== 'string' ||
    !Number.isInteger(Number(points)) || Number(points) < 1 || Number(points) > 10000 ||
    typeof publishedAt !== 'string' || !Number.isFinite(Date.parse(publishedAt))) {
    throw new Error('无法识别题目摘要')
  }
  return { id, versionId, title, category, difficulty, points: Number(points), publishedAt }
}

export async function loadPublished(signal: AbortSignal) {
  const response = await fetch(endpoint, {
    ...request, signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
  })
  checkAccess(response)
  if (response.status !== 200) throw new Error('读取失败')
  const data: unknown = await response.json()
  if (!Array.isArray(data)) throw new Error('无法识别发布列表')
  return data.map(summary)
}

export class PublishError extends Error {}

// 写请求只在当前表单提交期间存在，不交给 Query 的 mutation 缓存。
export async function publish(draft: PublishRequest, signal: AbortSignal) {
  const options = { ...request, signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]) }
  const token = await fetch('/api/admin/antiforgery', options)
  checkAccess(token)
  if (token.status !== 200) throw new PublishError('无法获取发布凭证，请重试。')
  const { requestToken }: RequestVerification = await token.json()
  if (typeof requestToken !== 'string' || !requestToken) throw new PublishError('无法确认发布凭证，请重试。')

  const response = await fetch(endpoint, {
    ...options,
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': requestToken },
    body: JSON.stringify(draft),
  })
  checkAccess(response)
  if (response.status === 400) {
    const fields = {
      title: '题目名称', summary: '简介', category: '方向', topic: '专题', body: '题面',
      instructions: '作答要求', difficulty: '难度', points: '分值', answer: '标准答案',
    }
    const problem = await response.json().catch(() => null)
    const names = Object.entries(fields).filter(([key]) => problem?.errors?.[key]).map(([, label]) => label)
    throw new PublishError(`校验未通过，请检查${names.join('、') || '题目信息'}。`)
  }
  if (response.status === 409) throw new PublishError('这道题已发布，请返回最近发布列表核对。')
  if (response.status !== 201) throw new Error('发布结果待确认')
  return summary(await response.json())
}
