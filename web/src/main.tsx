import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  createRootRoute, createRoute, createRouter, lazyRouteComponent, Link, Outlet, RouterProvider,
} from '@tanstack/react-router'
import { MotionConfig } from 'motion/react'
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Account } from './accounts/account'
import { AccessPanel } from './ui/access'
import { Button } from './ui/button'
import './theme.css'

function Shell() {
  const [dark, setDark] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches)
  const [visible, setVisible] = useState(!document.hidden)
  useEffect(() => {
    const hide = () => setVisible(false)
    const sync = () => setVisible(!document.hidden)
    window.addEventListener('pagehide', hide)
    window.addEventListener('pageshow', sync)
    document.addEventListener('visibilitychange', sync)
    return () => {
      window.removeEventListener('pagehide', hide)
      window.removeEventListener('pageshow', sync)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [])

  return (
    <div className="shell" data-theme={dark ? 'dark' : 'light'}>
      <header>
        <div className="mx-auto flex h-18 items-center justify-between">
          <Link className="brand" to="/" aria-label="TayaGi 首页">
            <svg viewBox="0 0 32 32" width="29" height="29" aria-hidden="true">
              <path fill="#5577fa" d="M1 9 31 2 20 30l-6-12Z" />
              <path fill="#374dd6" d="M14 18 31 2 10 15 8 26Z" />
              <path fill="#afbfff" d="M8 26l6-8 2 4Z" />
            </svg>
            TayaGi
          </Link>
          <Button variant="quiet" onClick={() => setDark(!dark)}
            aria-label={dark ? '切换到浅色主题' : '切换到深色主题'}>{dark ? '☀' : '☾'}</Button>
        </div>
      </header>
      <main>{visible && <Outlet />}</main>
    </div>
  )
}

function Home() {
  return (
    <AccessPanel title="SecLabX" home>
      <p>网络安全综合靶场</p>
      <Link className="action" to="/account">账户中心　↗</Link>
    </AccessPanel>
  )
}

const root = createRootRoute({
  component: Shell,
  notFoundComponent: () => <Link to="/">页面不可用，返回首页</Link>,
})
const home = createRoute({ getParentRoute: () => root, path: '/', component: Home })
const account = createRoute({ getParentRoute: () => root, path: '/account', component: Account })
const admin = createRoute({
  getParentRoute: () => root,
  path: '/admin',
  component: lazyRouteComponent(() => import('./admin/admin'), 'Admin'),
})
const router = createRouter({ routeTree: root.addChildren([home, account, admin]) })
declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

const element = document.getElementById('root')
if (!element) throw new Error('缺少页面入口')
createRoot(element).render(
  <MotionConfig reducedMotion="user">
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </MotionConfig>,
)
