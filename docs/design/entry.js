// 仅接受当前标签从站内读页面发起的目标。回跳不读取外部链接参数。
const preview = {count:3, outage:false, failure:false}
const here = selector => document.querySelector(selector)
const isExercise = path => /^\/challenges\/[a-z0-9-]+$/i.test(path)
const gated = path => ['/challenges','/leaderboard','/account','/admin'].includes(path) || isExercise(path)

function destination(hash) {
  const [path, query] = (hash || '').slice(1).split('?')
  if (path === '/challenges') return {href:hash, title:new URLSearchParams(query).get('fav') === '1' ? '我的收藏' : '靶场'}
  if (isExercise(path)) return {href:'#'+path, title:'题目详情'}
  if (path === '/leaderboard') return {href:'#/leaderboard',title:'排行榜'}
  if (path === '/account') {
    const tab = new URLSearchParams(query).get('tab')
    const suffix = ['security','solved','favorites'].includes(tab) ? '?tab=' + tab : ''
    return {href:'#/account' + suffix,title:'账户中心'}
  }
  if (path === '/admin') return {href:'#/admin',title:'本站管理'}
  return {href:'#/',title:'首页'}
}

function closeMenus() {
  document.querySelectorAll(':popover-open').forEach(menu => menu.hidePopover())
}
function retryNotice() {
  preview.outage = false
  here('#notice-outage').checked = false
  renderNotice()
}
function updateRoleMenu() {
  const member = canPractice()
  const admin = canAdmin()
  const user = accounts.find(a => a.id === membership.active)
  const role = admin ? '本站管理员' : member ? '学员' : '未加入'
  here('#account-label').textContent = user ? user.name + ' · ' + role : ''
  here('#account-link').hidden = !member
  here('#admin-link').hidden = !admin
  here('#toggle-admin').hidden = !member
  here('#toggle-admin').textContent = admin ? '模拟仅撤销管理角色' : '模拟授予管理角色'
}
function updateHeader(page) {
  const member = canPractice()
  const user = accounts.find(a => a.id === membership.active)
  here('#profile').hidden = !user
  here('#profile').textContent = user ? user.name[0] : ''
  updateRoleMenu()
  here('#sign-in').hidden = !!user || page === 'login'
  here('#favorites').hidden = !member
  here('#ranking').hidden = !member
  here('#navigation').style.setProperty('--tabs', member ? 4 : 2)
  here('#accept').hidden = member || page === 'join'
  here('#scenes').hidden = !member || !['home','catalog','detail'].includes(page)
  here('#revoke').hidden = !member
  here('#public-count').parentElement.hidden = member || page !== 'home'
  here('#notice-outage').parentElement.hidden = member || page !== 'home'
  here('#invitation-tools').hidden = page !== 'join'
  if (page === 'join') here('#invite-mode').value = invitationFor(membership.active).status
  here('#simulate-failure').parentElement.hidden = !['login','join'].includes(page)
  if (page === 'home') setNav(0)
  else if (page === 'ranking') setNav(3)
  else if (page !== 'catalog' && page !== 'detail') setNav(-1)
}
function replaceRoute(hash, data = {}) {
  history.replaceState(data,'',hash)
  route()
}

// 切换身份时丢弃本页草稿、历史焦点和学员视图。已保存的成绩按身份分开。
function discardPrivateView() {
  closeMenus()
  transition?.skipTransition()
  story?.destroy()
  story = current = state = filters = null
  items = []
  itemById.clear()
  choices = {}
  if (typeof resetDetail === 'function') resetDetail()
  root.replaceChildren()
  window.scrollTo(0,0)
  here('#feedback').textContent = ''
}
function leaveAccount(next, pending) {
  membership.active = null
  saveMembership()
  discardPrivateView()
  replaceRoute(next, pending)
}
function authorizedDestination() {
  const {pending, origin} = history.state || {}
  const to = destination(pending)
  history.replaceState(origin === '#/' && isExercise(to.href.slice(1)) ? {origin} : {},'',to.href)
}

function showAccess(page, failure = false) {
  const people = accounts.map(account => {
    const {member,revoked} = membership[account.id]
    return {...account,member,revoked}
  })
  const user = people.find(a => a.id === membership.active)
  const invite = user && invitationFor(user.id)
  const {pending,origin} = history.state || {}
  const next = destination(pending)
  function failed() {
    if (!preview.failure) return false
    preview.failure = here('#simulate-failure').checked = false
    showAccess(page,true)
    return true
  }
  updateHeader(page)
  renderAccess({
    page, target:next.title, accounts:people, user, invite, revoked:user?.revoked, failure,
    onLogin(id) {
      if (failed()) return
      membership.active = id
      saveMembership()
      if (canPractice()) {
        authorizedDestination()
        route()
      } else replaceRoute('#/join',{pending,origin})
    },
    onJoin() {
      if (failed()) return
      if (redeemExample(user.id,invite)) {
        authorizedDestination()
        announce('已加入 SecLabX')
      }
      route()
    },
    onSwitch: () => leaveAccount('#/login', page === 'denied' ? {pending:destination(location.hash).href} : {pending,origin}),
    onRetry: () => showAccess(page),
    onIssue() {
      issueForCurrent('valid', Number(here('#invite-days').value))
      replaceRoute('#/join',{pending,origin})
    }
  })
  const title = root.querySelector('h1')
  document.title = title.textContent + ' · SecLabX'
  title.focus({preventScroll:true})
}

function initEntry() {
  here('#preview-tools').innerHTML = icon('sliders',18)
  here('#public-count').onchange = event => {
    preview.count = Number(event.target.value)
    route()
  }
  here('#notice-outage').onchange = event => {
    preview.outage = event.target.checked
    renderNotice()
  }
  here('#simulate-failure').onchange = event => { preview.failure = event.target.checked }
  here('#invite-days').value = defaultInvitationDays
  here('#reissue').onclick = () => {
    issueForCurrent('valid', Number(here('#invite-days').value))
    closeMenus()
    route()
  }
  here('#invite-mode').onchange = event => {
    issueForCurrent(event.target.value, Number(here('#invite-days').value))
    route()
  }
  here('#logout').onclick = () => leaveAccount('#/')
  here('#switch').onclick = () => leaveAccount('#/login')
  here('#toggle-admin').onclick = () => {
    if (!setAdminExample(!canAdmin())) return syncMembership()
    syncRoleView()
    announce(canAdmin() ? '已授予本站管理角色' : '已撤销管理角色，保留学员资格')
  }
  here('#revoke').onclick = () => {
    revokeCurrent()
    discardPrivateView()
    replaceRoute('#/join')
  }
  here('#reset').onclick = () => {
    resetExamples()
    discardPrivateView()
    preview.count = 3
    here('#public-count').value = '3'
    here('#invite-days').value = defaultInvitationDays
    preview.outage = here('#notice-outage').checked = false
    preview.failure = here('#simulate-failure').checked = false
    replaceRoute('#/')
    announce('示例已重置')
  }
}
