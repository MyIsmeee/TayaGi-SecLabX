import { useQuery } from '@tanstack/react-query'
import { useId } from 'react'
import type {
  AccountSession,
  AdminSession,
  GetAccountSessionData,
  GetAdminSessionData,
} from './generated'

const endpoints = {
  account: '/api/account/session',
  admin: '/api/admin/session',
} satisfies {
  account: GetAccountSessionData['url']
  admin: GetAdminSessionData['url']
}

type Session = { account: AccountSession; admin: AdminSession }
type Scope = keyof Session
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i

function isSession<T extends Scope>(scope: T, value: unknown): value is Session[T] {
  if (!value || typeof value !== 'object') return false
  if (!('displayName' in value) || typeof value.displayName !== 'string' || !value.displayName.trim()) return false
  if (scope === 'admin') {
    return 'operatorId' in value && typeof value.operatorId === 'string' && uuid.test(value.operatorId)
  }
  return 'userId' in value && typeof value.userId === 'string' && uuid.test(value.userId) &&
    'canAdmin' in value && typeof value.canAdmin === 'boolean'
}

export class AccessError extends Error {
  constructor(readonly status: number) {
    super('无法确认本站资格')
  }
}

async function readSession<T extends Scope>(scope: T, signal: AbortSignal): Promise<Session[T]> {
  const response = await fetch(endpoints[scope], {
    cache: 'no-store',
    credentials: 'same-origin',
    redirect: 'error',
    signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
  })
  if (response.status !== 200) throw new AccessError(response.status)
  const value: unknown = await response.json()
  if (!isSession(scope, value)) throw new AccessError(502)
  return value
}

export function useSession<T extends Scope>(scope: T) {
  // 每次进入受保护页面都建立独立查询，退出页面立即丢弃上次身份。
  const visit = useId()
  return useQuery({
    queryKey: ['session', scope, visit],
    queryFn: ({ signal }) => readSession(scope, signal),
    gcTime: 0,
    retry: false,
    networkMode: 'always',
    refetchInterval: 30000,
    refetchOnWindowFocus: 'always',
  })
}
