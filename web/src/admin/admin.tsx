import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import type { AdminSession, PublishedSummary } from '../api/generated'
import { AccessError, useSession } from '../api/session'
import { SessionStatus } from '../ui/access'
import { Button } from '../ui/button'
import { Editor } from './editor'
import halo from './halo.webp'
import { PublishedTable } from './published'
import { loadPublished } from './publishing'
import './admin.css'

export function Admin() {
  const { data, error, refetch } = useSession('admin')
  const [denied, setDenied] = useState<AccessError | null>(null)
  const suspend = useCallback((reason: AccessError) => {
    setDenied(reason)
    // 接口拒绝后销毁工作区。即使会话复核成功，也不自动重放发布或循环请求列表。
    void refetch()
  }, [refetch])

  if (error || !data || denied) {
    return <SessionStatus admin error={error ?? denied} retry={async () => {
      if ((await refetch()).isSuccess) setDenied(null)
    }} />
  }
  return <Workspace key={data.operatorId} session={data} onDenied={suspend} />
}

function Workspace({ session, onDenied }: {
  session: AdminSession
  onDenied: (error: AccessError) => void
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  const [editing, setEditing] = useState(false)
  const [notice, setNotice] = useState('')
  const client = useQueryClient()
  const queryKey = ['published', session.operatorId, useId()] as const
  const list = useQuery({
    queryKey,
    queryFn: ({ signal }) => loadPublished(signal),
    gcTime: 0,
    retry: false,
    networkMode: 'always',
  })
  useEffect(() => {
    document.title = '本站管理 · SecLabX'
    heading.current?.focus({ preventScroll: true })
  }, [])
  useEffect(() => {
    if (list.error instanceof AccessError) onDenied(list.error)
  }, [list.error, onDenied])

  function published(item: PublishedSummary) {
    void client.cancelQueries({ queryKey })
    client.setQueryData<PublishedSummary[]>(queryKey, items =>
      [item, ...(items ?? []).filter(row => row.id !== item.id)].slice(0, 50))
    setNotice(`已发布《${item.title}》`)
    setEditing(false)
    if (!list.data) void list.refetch()
  }

  if (list.error instanceof AccessError) return null
  return (
    <section className="administration">
      <div className="publication-banner">
        <div aria-hidden="true"><img src={halo} alt="" /></div>
        <h1 tabIndex={-1} ref={heading}>本站管理</h1>
        <p>{session.displayName} · 本站管理员</p>
        <Link className="action" to="/account"><span aria-hidden="true">←</span>返回账户中心</Link>
      </div>
      <div className="mt-8 mb-4 flex flex-wrap items-center gap-3">
        <h2>最近发布</h2>
        <p role="status" className="publish-notice">{notice}</p>
        <Button onClick={() => { setNotice(''); setEditing(true) }}>
          <span aria-hidden="true">＋</span>新建普通题
        </Button>
      </div>
      {list.isError ? (
        <div className="publication-sheet placeholder flex items-center justify-center gap-4" role="alert">
          最近发布加载失败
          <Button variant="quiet" onClick={() => list.refetch()}>重试</Button>
        </div>
      ) : list.data ? <PublishedTable data={list.data} /> : (
        <p className="publication-sheet placeholder" role="status">正在加载题目…</p>
      )}
      {editing && <Editor onPublished={published} onDismiss={() => {
        setEditing(false)
        void list.refetch()
      }} onDenied={onDenied} />}
    </section>
  )
}
