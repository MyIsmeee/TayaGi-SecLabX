const root = document.querySelector('#content')
const pageSize = 12
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const defaults = { category: '全部方向', status: '全部', fav: '', q: '', difficulty: '全部难度',
  topic: '全部专题', sort: '最新发布', view: 'grid', page: 1 }
let items = [], choices = {}, state, filters, current, scene, toastTimer, home, story
let dark = readExample(themeKey) === true
const itemById = new Map()
let navigationSequence = 0
const escapeHTML = value => String(value).replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

const scripts = new Map()
function loadExample(file) {
  if (!scripts.has(file)) {
    scripts.set(file,new Promise((resolve,reject) => {
      const script = document.createElement('script')
      script.src = file
      script.onload = resolve
      script.onerror = () => {
        scripts.delete(file)
        reject(new Error('未能加载本地示例'))
      }
      document.head.append(script)
    }))
  }
  return scripts.get(file)
}
function preparePractice() {
  if (!items.length) {
    items = practiceItems()
    for (const item of items) itemById.set(item.id,item)
    choices = {
      category: [defaults.category, ...new Set(items.map(item => item.category))],
      status: ['全部', '未解出', '已解出'], fav: ['', '1'],
      difficulty: [defaults.difficulty, ...new Set(items.map(item => item.difficulty))],
      topic: [defaults.topic, ...new Set(items.map(item => item.topic))],
      sort: [defaults.sort, '解出人数最多', '分值从高到低', '分值从低到高'], view: ['grid', 'list']
    }
    state = readRecord(membership.active)
  }
  syncData()
}
function applyTheme() {
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  const theme = document.querySelector('#theme')
  theme.innerHTML = icon(dark ? 'sun' : 'moon', 20)
  theme.title = dark ? '切换到浅色主题' : '切换到深色主题'
  theme.setAttribute('aria-label', theme.title)
}
function announce(text) {
  const feedback = document.querySelector('#feedback')
  feedback.textContent = text
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { feedback.textContent = '' }, 1600)
}
function favoriteButton(item) {
  const label = (item.favorite ? '取消收藏' : '收藏') + item.title
  return `<button class="favorite square" aria-label="${label}" title="${label}" data-favorite="${item.id}"
    aria-pressed="${item.favorite}">${icon('bookmark', 19)}</button>`
}
function backLink() {
  const origin = history.state?.origin
  const fromHero = origin === '#/'
  const arrow = icon('arrow-left',17)
  if (origin?.startsWith('#/account')) {
    return `<a href="${escapeHTML(origin)}" data-return>${arrow}返回账户中心</a>`
  }
  return (fromHero ? `<a href="#/" data-return>${arrow}返回首页</a>` : '') +
    `<a href="${escapeHTML(fromHero ? '#/challenges' : origin || '#/challenges')}" ${fromHero ? '' : 'data-return'}>
      ${fromHero ? '' : arrow}返回靶场</a>`
}
function listURL() {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(filters)) {
    if (defaults[key] !== value) params.set(key, value)
  }
  return '#/challenges' + (params.size ? '?' + params : '')
}
function parseFilters(query) {
  const params = new URLSearchParams(query)
  const result = { ...defaults }
  for (const [key, values] of Object.entries(choices)) {
    if (values.includes(params.get(key))) result[key] = params.get(key)
  }
  result.q = (params.get('q') || '').slice(0, 80)
  result.page = Math.max(1, Math.floor(Number(params.get('page'))) || 1)
  return result
}
function updateScenes() {
  const scenarios = current
    ? { normal: '正常', offline: '网络中断', updated: '版本变化', removed: '题目下架' }
    : { normal: '正常', failed: '加载失败' }
  document.querySelector('#scenes').innerHTML = icon('sliders', 16) +
    `<span>${scene === 'normal' ? '预览状态' : scenarios[scene]}</span>`
  document.querySelector('#scenes').setAttribute('aria-label', '预览状态，当前' + scenarios[scene])
  const picker = document.querySelector('#scene-picker')
  picker.innerHTML = '<strong>设计稿状态</strong>' + Object.entries(scenarios).map(([id, label]) =>
    `<button data-scene="${id}" aria-pressed="${scene === id}">${label}${scene === id ? icon('check') : ''}</button>`).join('')
  picker.querySelectorAll('button').forEach(button => {
    button.onclick = () => {
      picker.hidePopover()
      setScene(button.dataset.scene)
    }
  })
}
function setScene(next) {
  if (home) leaveStory()
  scene = next
  updateScenes()
  if (current) renderDetail(current, scene)
  else drawResults()
}
function remember(link = document.activeElement) {
  if (current || !root.querySelector('#results')) return
  if (home && !story.expanded) {
    history.replaceState({ front: story.index, id: link?.closest('article')?.dataset.id, cover: !!link?.closest('.art') }, '')
    return
  }
  history.replaceState({
    front: story?.index, y: scrollY - (story?.distance || 0), expanded:home,
    ...listFocus(link)
  }, '')
}
function listFocus(link) {
  const card = link?.closest('#results article')
  if (!card) return {}
  const index = [...root.querySelectorAll('#results article')].indexOf(card)
  const type = link.closest('.favorite') ? '.favorite' : link.closest('.art') ? '.art a' : 'h2 a'
  return {id:card.dataset.id, pos:((filters?.page || 1) - 1)*pageSize + index, type}
}
function restorePosition(saved) {
  if (home) story.restore(story.distance + (saved.y || 0))
  else window.scrollTo(0, saved.y || 0)
  restoreListFocus(saved)
}
function restoreListFocus(saved) {
  if (!saved.id) return
  const cards = [...root.querySelectorAll('#results article')]
  const slot = saved.pos - ((filters?.page || 1) - 1) * pageSize
  const target = cards.find(card => card.dataset.id === saved.id) || cards[Math.min(slot, cards.length - 1)]
  const link = target?.querySelector(saved.type) || root.querySelector('.empty button, .empty a')
  link?.focus({ preventScroll: true })
  link?.scrollIntoView({ block: 'nearest' })
}

function setNav(index) {
  const nav = document.querySelector('#navigation')
  if (nav.dataset.position === String(index)) return
  nav.dataset.position = index
  nav.style.setProperty('--selected',index)
  Array.from(nav.children).forEach((link,i) => {
    if (i === index) link.setAttribute('aria-current','page')
    else link.removeAttribute('aria-current')
  })
}


// 滚动仅展开首页。显式进入靶场或操作筛选后才使用独立题库地址。
function leaveStory() {
  const y = Math.max(0,scrollY-story.distance)
  const front = story.index
  story.destroy()
  story = null
  home = false
  history.replaceState({ front }, '', '#/')
  history.pushState({}, '', listURL())
  window.scrollTo(0,y)
  setNav(1)
  document.title = '靶场 · SecLabX'
}
function enterLibrary() {
  if (story.expanded) leaveStory()
  else story.expand(() => {
    leaveStory()
    root.querySelector('#catalog-title').focus({preventScroll:true})
  })
}
function renderMissing(label) {
  updateHeader('missing')
  document.title = label + ' · SecLabX'
  root.innerHTML = `<section class="catalog"><h1 id="catalog-title" tabindex="-1">${label}</h1>
    <p><a class="secondary" href="#/challenges">返回靶场</a></p></section>`
  root.querySelector('h1').focus({preventScroll:true})
}
function renderHome(saved) {
  document.title = 'SecLabX · 网络安全综合靶场'
  updateHeader('home')
  filters = {...defaults}
  if (canPractice()) renderList()
  else renderPublic()
  story = mountHome(saved.front || 0)
  if (saved.expanded) restorePosition(saved)
  else if (saved.id) root.querySelector('#deck [data-slot="0"] ' + (saved.cover ? '.art a' : 'h2 a'))?.focus({preventScroll:true})
}

// 每次直达、刷新、返回均重新选择公开、加入或学员视图。登录页本身不接收地址参数。
async function route() {
  const id = ++navigationSequence
  let [path,query] = location.hash.slice(1).split('?')
  path ||= '/'
  if (gated(path) && !canPractice()) {
    const gate = membership.active ? '/join' : '/login'
    const {origin} = history.state || {}
    history.replaceState({pending:destination(location.hash).href,origin},'', '#' + gate)
    path = gate
  }
  if (path === '/login' || path === '/join') {
    if (canPractice()) {
      authorizedDestination()
      return route()
    }
    path = membership.active ? '/join' : '/login'
    if (location.hash !== '#'+path) history.replaceState(history.state,'','#'+path)
  }
  const management = path === '/admin'
  if (canPractice() && (path === '/' || gated(path)) && (!management || canAdmin())) {
    try {
      const needed = [loadExample(management ? 'admin.js' : 'practice.js')]
      if (path === '/account') needed.push(loadExample('account.js'))
      if (isExercise(path)) needed.push(loadExample('detail.js'))
      if (path === '/leaderboard') needed.push(loadExample('leaderboard.js'))
      await Promise.all(needed)
    } catch {
      if (navigationSequence !== id) return
      discardPrivateView()
      home = false
      return renderMissing('页面加载失败，请检查网页稿文件是否完整')
    }
    if (navigationSequence !== id || !canPractice()) return
    if (!management) preparePractice()
  }
  const next = isExercise(path) ? itemById.get(path.slice('/challenges/'.length)) : null
  const saved = history.state || {}
  changePage(next || current, !!next, () => {
    if (id !== navigationSequence) return
    story?.destroy()
    story = null
    current = next
    home = path === '/'
    scene = 'normal'
    updateScenes()
    window.scrollTo(0,0)
    if (home) return renderHome(saved)
    if (path === '/login' || path === '/join') return showAccess(path.slice(1))
    if (management) {
      if (!canAdmin()) return showAccess('denied')
      updateHeader('admin')
      document.title = '本站管理 · SecLabX'
      return renderAdmin()
    }
    if (path === '/account') {
      updateHeader('account')
      return renderAccount(query,saved)
    }
    if (path === '/leaderboard') {
      updateHeader('ranking')
      document.title = '排行榜 · SecLabX'
      return renderRanking()
    }
    if (current) {
      updateHeader('detail')
      document.title = current.title + ' · 靶场 · SecLabX'
      setNav(saved.origin?.startsWith('#/account') ? -1 : saved.origin?.includes('fav=1') ? 2 : 1)
      renderDetail(current,scene)
      root.querySelector('h1').focus({preventScroll:true})
    } else if (path === '/challenges') {
      updateHeader('catalog')
      document.title = '靶场 · SecLabX'
      filters = parseFilters(query)
      renderList()
      restorePosition(saved)
    } else renderMissing(path.startsWith('/challenges/') ? '题目不可用' : '页面不可用')
  })
}
root.addEventListener('click', event => {
  if (!canPractice()) return
  const favorite = event.target.closest('[data-favorite]')
  if (favorite) {
    const item = itemById.get(favorite.dataset.favorite)
    if (item.favorite) state.favorites = state.favorites.filter(id => id !== item.id)
    else state.favorites.push(item.id)
    save()
    syncData()
    if (root.querySelector('.account-page')) refreshAccount(favorite)
    else if (!current && !home && filters?.fav) {
      const position = listFocus(favorite)
      drawResults(true)
      restoreListFocus(position)
    } else {
      refreshCard(item)
      if (!reducedMotion.matches) favorite.querySelector('svg').animate([
        { scale: 1 }, { scale: item.favorite ? 1.22 : .82 }, { scale: 1 }
      ], { duration: 240, easing: 'ease-out' })
    }
    announce(item.favorite ? '已加入收藏' : '已取消收藏')
  }
  const page = event.target.closest('[data-page]')
  if (page) {
    change({ page: Number(page.dataset.page) })
    window.scrollTo(0, 0)
    root.querySelector('article h2 a').focus({ preventScroll: true })
  }
})
document.addEventListener('click', event => {
  const link = event.target.closest('a')
  if (!link || event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
  const href = link.getAttribute('href')
  if (href === '#content') {
    event.preventDefault()
    root.focus()
    return
  }
  if (!href?.startsWith('#/')) return
  event.preventDefault()
  closeMenus()
  if (link.hasAttribute('data-return') && history.state?.origin) {
    history.back()
    return
  }
  if (home && canPractice() && href === '#/challenges') return enterLibrary()
  if (home && href === '#/') return story.collapse()
  remember(link)
  let origin = null
  if (root.querySelector('#results') && href.startsWith('#/challenges/')) {
    if (root.querySelector('.account-page')) origin = location.hash
    else origin = home && (!canPractice() || !story.expanded) ? '#/' : listURL()
  }
  if (location.hash !== href) history.pushState({origin},'',href)
  route()
})
document.addEventListener('keydown', event => {
  if (!canPractice() || !root.querySelector('#query') || event.isComposing || !(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k') return
  event.preventDefault()
  if (home) leaveStory()
  root.querySelector('#query').select()
})

here('#theme').onclick = () => {
  dark = !dark
  writeExample(themeKey, dark)
  applyTheme()
}

// 角色单独变更不打断作答，也不重建首页卡组。
function syncRoleView() {
  closeMenus()
  updateRoleMenu()
  const path = location.hash.split('?')[0]
  if (path === '#/admin' || path === '#/account') {
    if (path === '#/admin' && !canAdmin()) root.replaceChildren()
    return route()
  }
}
function syncMembership(restored = false) {
  const active = membership.active
  const member = canPractice()
  membership = loadMembership()
  if (member && (!canPractice() || active !== membership.active)) {
    discardPrivateView()
    return replaceRoute(membership.active && !canPractice() ? '#/join' : '#/')
  }
  if (active && !membership.active) {
    discardPrivateView()
    return replaceRoute('#/')
  }
  if (!restored && member && canPractice()) return syncRoleView()
  if (restored && canPractice() && state) state = readRecord(active)
  route()
}
window.addEventListener('storage', event => {
  if (event.key === themeKey || event.key === null) {
    dark = readExample(themeKey) === true
    applyTheme()
  }
  if (event.key === accessKey || event.key === null) return syncMembership()
  if (!canPractice() || !state || !accounts.some(a => practiceKey(a.id) === event.key)) return
  const previous = state
  const solved = current?.solved
  state = readRecord(membership.active)
  const reset = state.reset !== previous.reset || event.newValue === null
  if (reset && typeof resetDetail === 'function') resetDetail()
  syncData()
  if (root.querySelector('.account-page')) return refreshAccount()
  if (current && (reset || current.solved !== solved)) renderDetail(current,scene)
  else if (current) refreshCard(current)
  else if (home) items.slice(0,pageSize).forEach(refreshCard)
  else if (root.querySelector('#results')) {
    const position = listFocus(document.activeElement)
    drawResults()
    restoreListFocus(position)
  }
})
history.scrollRestoration = 'manual'
window.addEventListener('popstate', () => {
  closeMenus()
  if (history.state?.pending) history.replaceState({},'')
  route()
})
window.addEventListener('pageshow', event => {
  if (event.persisted) syncMembership(true)
})
initEntry()
applyTheme()
route()
