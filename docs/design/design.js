// 静态设计稿。所有数据均为虚构示例。
const directions = ['全部方向', '取证分析', '数据分析', 'Web', '编程', 'Misc']
const items = [
  ['a', '消失的时间戳', '取证分析', '简单', 100, 284, '时间序列', '从展览记录中还原缺失的时间。'],
  ['b', '星轨观测手记', '数据分析', '中等', 200, 167, '数据处理', '比较观测清晰度，计算累计观测时长。'],
  ['c', '纸飞机航线', 'Web', '简单', 100, 236, '页面结构', '在航线页面的标记中找到目的地。'],
  ['d', '像素花园', 'Misc', '简单', 100, 318, '图形推理', '观察像素花圃，统计指定颜色的方块。'],
  ['e', '回声档案', '取证分析', '中等', 200, 129, '数据处理', '读取录音元数据，换算采样率。'],
  ['f', '雾中灯塔', '编程', '简单', 100, 201, '时间序列', '从灯塔的亮度记录中找出峰值。'],
  ['g', '蓝图碎片', 'Web', '中等', 200, 95, '页面结构', '根据页面图层的叠放顺序找出顶层。'],
  ['h', '云端气象站', '数据分析', '简单', 100, 176, '数据处理', '汇总气象站记录，计算平均气温。'],
  ['i', '失序的磁带', '取证分析', '中等', 200, 104, '时间序列', '按录制时间重排散落的磁带。'],
  ['j', '折叠空间', '编程', '中等', 200, 88, '图形推理', '推算连续对折后纸张的厚度。'],
  ['k', '信号之森', '数据分析', '简单', 100, 159, '数据处理', '在采样记录里找出最常见的信号。'],
  ['l', '月面漫游', 'Misc', '中等', 200, 79, '图形推理', '跟随月球车的足迹，确定最终坐标。']
].map(([id, title, category, difficulty, points, count, topic, summary]) =>
  ({ id, title, category, difficulty, points, baseCount: count, topic, summary }))

const root = document.querySelector('#content')
const pageSize = 12
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const defaults = { category: '全部方向', status: '全部', fav: '', q: '', difficulty: '全部难度',
  topic: '全部专题', sort: '最新发布', view: 'grid', page: 1 }
const choices = {
  category: directions, status: ['全部', '未解出', '已解出'], fav: ['', '1'],
  difficulty: [defaults.difficulty, '简单', '中等'],
  topic: [defaults.topic, ...new Set(items.map(item => item.topic))],
  sort: [defaults.sort, '解出人数最多', '分值从高到低', '分值从低到高'], view: ['grid', 'list']
}
let filters, current, scene, toastTimer, home, story
const escapeHTML = value => String(value).replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

// 部分浏览器禁止 file: 持久化，仍允许在当前页面操作。
function readState() {
  try { return JSON.parse(localStorage.getItem('seclabx.design')) } catch { return null }
}
const initialSolved = ['e', 'g']
let state = readState() || { favorites: [], solved: [...initialSolved], dark: false }
function save() {
  try { localStorage.setItem('seclabx.design', JSON.stringify(state)) } catch {}
}
function syncData() {
  for (const item of items) {
    item.solved = state.solved.includes(item.id)
    item.count = item.baseCount + Number(item.solved && !initialSolved.includes(item.id))
    item.favorite = state.favorites.includes(item.id)
  }
}
function markSolved(item) {
  if (item.solved) return
  state.solved.push(item.id)
  save()
  syncData()
}
function applyTheme() {
  document.documentElement.dataset.theme = state.dark ? 'dark' : 'light'
  const theme = document.querySelector('#theme')
  theme.innerHTML = icon(state.dark ? 'sun' : 'moon', 20)
  theme.title = state.dark ? '切换到浅色主题' : '切换到深色主题'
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
  if (current) return
  if (home && !story.expanded) {
    history.replaceState({ front: story.index, id: link?.closest('article')?.dataset.id, cover: !!link?.closest('.art') }, '')
    return
  }
  const card = link?.closest('article')
  const pos = [...root.querySelectorAll('#results article')].indexOf(card)
  history.replaceState({
    front: story?.index, y: scrollY - (story?.distance || 0), expanded:home,
    id: card?.dataset.id, pos: pos < 0 ? -1 : (filters.page - 1) * pageSize + pos,
    type: link?.closest('.art') ? '.art a' : 'h2 a'
  }, '')
}
function restorePosition(saved) {
  const cards = [...root.querySelectorAll('#results article')]
  const slot = saved.pos - (filters.page - 1) * pageSize
  const target = cards.find(card => card.dataset.id === saved.id) || cards[Math.min(slot, cards.length - 1)]
  if (home) story.restore(story.distance + saved.y)
  else window.scrollTo(0, saved.y || 0)
  if (saved.pos >= 0) {
    const link = target?.querySelector(saved.type) || root.querySelector('.empty button')
    link?.focus({ preventScroll: true })
    link?.scrollIntoView({ block: 'nearest' })
  }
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
function route() {
  const [path, query] = location.hash.slice(1).split('?')
  const next = items.find(item => path === '/challenges/' + item.id)
  const from = current
  changePage(next || from, !!next, () => {
    story?.destroy()
    story = null
    current = next
    home = !path || path === '/'
    const saved = history.state || {}
    scene = 'normal'
    updateScenes()
    syncData()
    document.title = home ? 'SecLabX · 网络安全综合靶场' : (current ? current.title + ' · ' : '') + '靶场 · SecLabX'
    window.scrollTo(0,0)
    if (current) {
      setNav(saved.origin?.includes('fav=1') ? 2 : 1)
      renderDetail(current,scene)
      root.querySelector('h1').focus({preventScroll:true})
    } else {
      filters = parseFilters(query)
      renderList()
      if (home) {
        story = mountHome(saved.front || 0)
        if (saved.expanded) restorePosition(saved)
        else if (saved.id) root.querySelector('#deck [data-slot="0"] ' + (saved.cover ? '.art a' : 'h2 a'))?.focus({preventScroll:true})
      } else restorePosition(saved)
    }
  })
}
root.addEventListener('click', event => {
  const favorite = event.target.closest('[data-favorite]')
  if (favorite) {
    const item = items.find(item => item.id === favorite.dataset.favorite)
    if (item.favorite) state.favorites = state.favorites.filter(id => id !== item.id)
    else state.favorites.push(item.id)
    save()
    syncData()
    if (!current && !home && filters.fav) {
      const slot = [...root.querySelectorAll('.favorite')].indexOf(favorite)
      drawResults(true)
      const buttons = root.querySelectorAll('.favorite')
      const next = buttons[Math.min(slot, buttons.length - 1)] || root.querySelector('.empty button')
      next.focus()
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
  if (link.hasAttribute('data-return') && history.state?.origin) {
    history.back()
    return
  }
  if (home && href === '#/challenges') return enterLibrary()
  if (home && href === '#/') return story.collapse()
  remember(link)
  const origin = !current && href.startsWith('#/challenges/') ? (home && !story.expanded ? '#/' : listURL()) : null
  if (location.hash !== href) history.pushState({origin},'',href)
  route()
})
document.addEventListener('keydown', event => {
  if (current || event.isComposing || !(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k') return
  event.preventDefault()
  if (home) leaveStory()
  root.querySelector('#query').select()
})
document.querySelector('#theme').onclick = () => {
  state.dark = !state.dark
  save()
  applyTheme()
}
document.querySelector('#reset').onclick = () => {
  document.querySelector('#account').hidePopover()
  state = { favorites: [], solved: [...initialSolved], dark: state.dark }
  save()
  resetDetail()
  route()
  announce('示例数据已重置')
}
history.scrollRestoration = 'manual'
window.addEventListener('popstate', route)
window.addEventListener('storage', event => {
  if (event.key !== 'seclabx.design') return
  const solved = current?.solved
  state = readState() || state
  applyTheme()
  syncData()
  if (current && current.solved !== solved) renderDetail(current, scene)
  else if (current) refreshCard(current)
  else if (home) items.forEach(refreshCard)
  else drawResults()
})
applyTheme()
route()
