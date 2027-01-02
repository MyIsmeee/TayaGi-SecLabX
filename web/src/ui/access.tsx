import { Link } from '@tanstack/react-router'
import { motion } from 'motion/react'
import { type ReactNode, useEffect, useRef } from 'react'
import { AccessError } from '../api/session'
import { Button } from './button'
import sculpture from '../assets/knot.webp'

export function AccessPanel({ title, children, home = false }: {
  title: string
  children: ReactNode
  home?: boolean
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    document.title = title === 'SecLabX' ? 'SecLabX · 网络安全综合靶场' : `${title} · SecLabX`
    heading.current?.focus({ preventScroll: true })
  }, [title])
  return (
    <motion.section className={home ? 'access home' : 'access'} initial={{ y: 8 }} animate={{ y: 0 }} transition={{ duration: 0.24 }}>
      {home ? <div className="cover" aria-hidden="true">
        <img alt="" src={sculpture} width="640" height="640" />
      </div> : <div className="pass" aria-hidden="true">
        <div>
          <span>TAYAGI　 /　 ACCESS PASS</span>
          <strong>SecLabX</strong>
          <i />
          <img alt="" src={sculpture} width="640" height="640" />
        </div>
      </div>}
      <div className="min-w-0">
        {home && <div className="eyebrow">TAYAGI　 /　 CYBER RANGE</div>}
        <h1 ref={heading} tabIndex={-1}>{title}</h1>
        {children}
      </div>
    </motion.section>
  )
}

export function SessionStatus({ error, retry, admin = false }: {
  error: Error | null
  retry: () => void
  admin?: boolean
}) {
  if (!error) return <p role="status" className="text-center">正在核验本站资格…</p>
  const status = error instanceof AccessError ? error.status : 0
  const [title, reason] = status === 401
    ? ['尚未登录', '请先通过 Aegis 登录，再重新检查本站资格。']
    : status === 403
      ? ['暂无访问权限', admin ? '仅本站管理员可以访问此页面。' : '此账户尚未获得本站访问资格。']
      : ['暂时无法核验', '未能确认当前身份，请稍后重试。']
  return (
    <AccessPanel title={title}>
      <p role="alert">{reason}</p>
      <div className="flex flex-wrap items-center gap-6">
        <Button onClick={retry}>重新检查</Button>
        {admin && <Link to="/account">返回账户中心</Link>}
      </div>
    </AccessPanel>
  )
}
