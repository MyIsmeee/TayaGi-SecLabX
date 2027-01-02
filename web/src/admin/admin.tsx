import { Link } from '@tanstack/react-router'
import { useSession } from '../api/session'
import { AccessPanel, SessionStatus } from '../ui/access'

export function Admin() {
  const { data, error, refetch } = useSession('admin')
  if (error || !data) return <SessionStatus admin error={error} retry={refetch} />

  return (
    <AccessPanel title="本站管理">
      <p>{data.displayName} · 本站管理员</p>
      <Link className="action" to="/account">返回账户中心</Link>
    </AccessPanel>
  )
}
