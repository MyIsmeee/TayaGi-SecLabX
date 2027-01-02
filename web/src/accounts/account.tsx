import { Link } from '@tanstack/react-router'
import { useSession } from '../api/session'
import { AccessPanel, SessionStatus } from '../ui/access'

export function Account() {
  const { data, error, refetch } = useSession('account')
  if (error || !data) return <SessionStatus error={error} retry={refetch} />

  return (
    <AccessPanel title="账户中心">
      <dl className="identity">
        <div><dt>个人资料</dt><dd>{data.displayName}</dd></div>
        <div><dt>本站资格</dt><dd>已获准</dd></div>
        <div><dt>本站角色</dt><dd>{data.canAdmin ? '学员、本站管理员' : '学员'}</dd></div>
      </dl>
      {data.canAdmin && <Link className="action" to="/admin">本站管理　↗</Link>}
    </AccessPanel>
  )
}
