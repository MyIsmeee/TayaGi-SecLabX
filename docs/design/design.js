// 静态设计稿。所有数据均为虚构示例。
const directions = { 全部方向: 'layers', 取证分析: 'search', 数据分析: 'chart', Web: 'web', 编程: 'code', Misc: 'misc' }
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
const pageSize = 9
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const defaults = { category: '全部方向', status: '全部', fav: '', q: '', difficulty: '全部难度',
  topic: '全部专题', sort: '最新发布', view: 'grid', page: 1 }
const choices = {
  category: Object.keys(directions), status: ['全部', '未解出', '已解出'], fav: ['', '1'],
  difficulty: [defaults.difficulty, '简单', '中等'],
  topic: [defaults.topic, ...new Set(items.map(item => item.topic))],
  sort: [defaults.sort, '解出人数最多', '分值从高到低', '分值从低到高'], view: ['grid', 'list']
}
let filters, current, scene, toastTimer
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
  return `<a href="${escapeHTML(history.state?.origin || '#/challenges')}" data-return>靶场</a>`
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
function select(key, label, glyph) {
  return `<label class="chooser">${icon(glyph, 16)}
    <select aria-label="${label}" data-select="${key}">${choices[key].map(value =>
      `<option ${filters[key] === value ? 'selected' : ''}>${value}</option>`).join('')}</select>
    ${icon('chevron-down', 15)}</label>`
}
function renderList() {
  root.innerHTML = `<h1 class="sr-only">靶场</h1><div class="catalog">
    <aside aria-label="题目方向">
      <h2>题目方向</h2>
      <div class="categories">${choices.category.map(category =>
        `<button data-category="${category}">${icon(directions[category], 19)}${category}
          <span>${items.filter(item => category === defaults.category || item.category === category).length}</span></button>`
      ).join('')}</div>
    </aside>
    <section class="library" aria-label="靶场">
      <div class="filters">
        <div class="filter-line">
          <div class="segments" role="group" aria-label="解出状态">
            ${choices.status.map(status => `<button data-status="${status}">${status}</button>`).join('')}
          </div>
          <button id="favorites">${icon('bookmark', 17)}我的收藏</button>
          <div class="query">${icon('search', 19)}
            <input type="text" id="query" placeholder="搜索题目、知识点" aria-label="搜索题目、知识点" maxlength="80" autocomplete="off">
            <kbd>Ctrl K</kbd><button class="square" id="clear" aria-label="清空搜索">${icon('clear', 16)}</button>
          </div>
        </div>
        <div class="filter-line options">
          ${select('difficulty', '难度', 'signal')}${select('topic', '专题', 'tag')}
          <span class="total" role="status"></span>
          ${select('sort', '排序', 'sort')}
          <div class="views" role="group" aria-label="题目视图">
            ${choices.view.map(view => `<button class="square" data-view="${view}"
              aria-label="${view === 'grid' ? '卡片视图' : '列表视图'}">${icon(view, 17)}</button>`).join('')}
          </div>
        </div>
      </div>
      <div id="results"></div>
      <nav class="pages" aria-label="分页"></nav>
    </section>
  </div>`
  const query = root.querySelector('#query')
  query.value = filters.q
  let composing = false
  function search() {
    if (!composing && query.value !== filters.q) change({ q: query.value }, true)
  }
  query.addEventListener('compositionstart', () => { composing = true })
  query.addEventListener('compositionend', () => {
    composing = false
    search()
  })
  query.oninput = event => { if (!event.isComposing) search() }
  root.querySelector('#clear').onclick = () => { query.value = ''; search(); query.focus() }
  root.querySelector('#favorites').onclick = () => change({ fav: filters.fav ? '' : '1' })
  for (const key of ['category', 'status', 'view']) {
    root.querySelectorAll('[data-' + key + ']').forEach(button => {
      button.onclick = () => change({ [key]: button.dataset[key] })
    })
  }
  root.querySelectorAll('select').forEach(el => {
    el.onchange = () => change({ [el.dataset.select]: el.value })
  })
  drawResults()
}

function card(item) {
  const href = '#/challenges/' + item.id
  return `<article class="challenge" data-id="${item.id}">
    <div class="art">
      <a href="${href}" aria-label="${item.title}封面">${cover(item)}</a>
      <span class="category">${item.category}</span>
    </div>
    ${favoriteButton(item)}
    <div class="description">
      <div class="title-line">
        <h2><a href="${href}">${item.title}</a></h2>
        <span class="difficulty ${item.difficulty === '简单' ? 'easy' : 'medium'}">${item.difficulty}</span>
      </div>
      <p>${item.summary}</p>
    </div>
    <footer>
      <span class="points">${icon('trophy', 16)}${item.points} 分</span>
      <span>${icon('users', 16)}${item.count} 人解出</span>
      <span class="solution ${item.solved ? 'solved' : ''}">${item.solved ? icon('check', 16) + '已解出' : '未解出'}</span>
    </footer>
  </article>`
}

function matches() {
  const { category, status, fav, q, difficulty, topic, sort } = filters
  const result = items.filter(item =>
    (category === defaults.category || category === item.category) &&
    (status === defaults.status || (status === '已解出') === item.solved) &&
    (!fav || item.favorite) &&
    (difficulty === defaults.difficulty || difficulty === item.difficulty) &&
    (topic === defaults.topic || topic === item.topic) &&
    [item.title, item.topic, item.category, item.summary].join(' ').toLowerCase().includes(q.trim().toLowerCase()))
  if (sort === '解出人数最多') result.sort((a, b) => b.count - a.count)
  if (sort === '分值从高到低') result.sort((a, b) => b.points - a.points)
  if (sort === '分值从低到高') result.sort((a, b) => a.points - b.points)
  return result
}

function drawResults(moveCards = false) {
  const previous = new Map()
  if (moveCards && !reducedMotion.matches) {
    root.querySelectorAll('.challenge').forEach(el => previous.set(el.dataset.id, el.getBoundingClientRect()))
  }
  for (const key of ['category', 'status', 'view']) {
    root.querySelectorAll('[data-' + key + ']').forEach(button =>
      button.setAttribute('aria-pressed', filters[key] === button.dataset[key]))
  }
  root.querySelector('#favorites').setAttribute('aria-pressed', !!filters.fav)
  root.querySelector('#clear').hidden = !filters.q
  root.querySelector('kbd').hidden = !!filters.q
  const all = matches()
  const pages = Math.max(1, Math.ceil(all.length / pageSize))
  filters.page = Math.min(pages, filters.page)
  const offset = (filters.page - 1) * pageSize
  const results = root.querySelector('#results')
  root.querySelector('.total').textContent = scene === 'failed' ? '' : `共 ${all.length} 道题`
  root.querySelector('.pages').innerHTML = ''
  if (scene === 'failed') {
    empty('alert', '题目加载失败', '筛选条件已保留，请稍后重试。', '重新加载', () => setScene('normal'))
  } else if (!all.length) {
    if (filters.fav && !state.favorites.length) {
      empty('bookmark', '还没有收藏题目', '点击题卡上的书签，即可在这里找到它。', '浏览全部题目', resetFilters)
    } else {
      empty('search', '没有找到匹配的题目', '试试其他关键词，或放宽筛选条件。', '清空筛选', resetFilters)
    }
  } else {
    results.className = filters.view
    results.innerHTML = all.slice(offset, offset + pageSize).map(card).join('')
    if (previous.size) {
      for (const el of results.children) {
        const from = previous.get(el.dataset.id)
        if (!from) continue
        const to = el.getBoundingClientRect()
        const x = from.left - to.left
        const y = from.top - to.top
        if (x || y) el.animate([
          { transform: `translate(${x}px,${y}px)` }, { transform: 'none' }
        ], { duration: 230, easing: 'cubic-bezier(.2,.8,.2,1)' })
      }
    }
    if (pages > 1) {
      const page = (n, label, content) =>
        `<button data-page="${n}" aria-label="${label}" ${n === filters.page ? 'aria-current="page"' : ''}
          ${n < 1 || n > pages ? 'disabled' : ''}>${content}</button>`
      root.querySelector('.pages').innerHTML = page(filters.page - 1, '上一页', icon('chevron-left')) +
        Array.from({length: pages}, (_, i) => page(i + 1, `第 ${i + 1} 页`, i + 1)).join('') +
        page(filters.page + 1, '下一页', icon('chevron-right'))
    }
  }
  history.replaceState(history.state, '', listURL())
}

function empty(glyph, title, hint, action, run) {
  const results = root.querySelector('#results')
  results.className = 'empty'
  results.innerHTML = `${icon(glyph, 32)}<h2>${title}</h2><p>${hint}</p><button class="primary">${action}</button>`
  results.querySelector('button').onclick = run
}
function resetFilters() {
  change({ ...defaults, view: filters.view })
  renderList()
  root.querySelector('#query').focus()
}
function change(patch, replace = false) {
  if (Object.entries(patch).every(([key, value]) => filters[key] === value)) return
  const preserve = 'view' in patch || 'page' in patch
  if (!replace) remember()
  filters = { ...filters, ...(!preserve && { page: 1 }), ...patch }
  if (!replace) history.pushState({}, '', listURL())
  drawResults(!preserve)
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
  scene = next
  updateScenes()
  if (current) renderDetail(current, scene)
  else drawResults()
}
function remember(link = document.activeElement) {
  if (current) return
  const card = link?.closest('article')
  const pos = [...root.querySelectorAll('article')].indexOf(card)
  history.replaceState({
    y: scrollY, id: card?.dataset.id, pos: pos < 0 ? -1 : (filters.page - 1) * pageSize + pos,
    type: link?.closest('.art') ? '.art a' : 'h2 a'
  }, '')
}
function restorePosition(saved) {
  const cards = [...root.querySelectorAll('article')]
  const slot = saved.pos - (filters.page - 1) * pageSize
  const target = cards.find(card => card.dataset.id === saved.id) || cards[Math.min(slot, cards.length - 1)]
  window.scrollTo(0, saved.y || 0)
  if (saved.pos >= 0) {
    const link = target?.querySelector(saved.type) || root.querySelector('.empty button')
    link?.focus({ preventScroll: true })
    link?.scrollIntoView({ block: 'nearest' })
  }
}

// 只在同一题的封面前后均可见时衔接。转场层不参与点击或焦点导航。
function visibleCover(item) {
  if (!item || reducedMotion.matches) return
  const image = root.querySelector(`.detail header img, [data-id="${item.id}"] .art img`)
  const rect = image?.getBoundingClientRect()
  if (rect?.height && rect.top < innerHeight && rect.bottom > 0) return { image, rect }
}
function transitionCover(from, to, entering) {
  if (!from || !to) return
  const layer = to.image.cloneNode()
  layer.className = 'moving-cover'
  const start = from.rect
  const end = to.rect
  Object.assign(layer.style, {
    left: end.left + 'px', top: end.top + 'px', width: end.width + 'px', height: end.height + 'px'
  })
  document.body.append(layer)
  const x = start.left - end.left + (start.width - end.width) / 2
  const y = start.top - end.top + (start.height - end.height) / 2
  const duration = entering ? 520 : 420
  const animation = layer.animate([
    { transform: `translate(${x}px,${y}px) scale(${start.height / end.height})`, opacity: .85 },
    { opacity: .95, offset: .6 },
    { transform: 'none', opacity: 0 }
  ], { duration, easing: 'cubic-bezier(.2,.75,.25,1)' })
  to.image.animate([{ opacity: 0 }, { opacity: 0, offset: .45 }, { opacity: 1 }], { duration })
  animation.onfinish = () => layer.remove()
}
function route() {
  const [path, query] = location.hash.slice(1).split('?')
  const previous = current
  const next = items.find(item => path === '/challenges/' + item.id)
  document.querySelector('.moving-cover')?.remove()
  const from = !!previous !== !!next && visibleCover(previous || next)
  current = next
  scene = 'normal'
  updateScenes()
  syncData()
  document.title = (current ? current.title + ' · ' : '') + '靶场 · SecLabX'
  if (current) {
    renderDetail(current, scene)
    window.scrollTo(0, 0)
    const heading = root.querySelector('h1')
    if (heading) {
      heading.tabIndex = -1
      heading.focus({ preventScroll: true })
    }
  } else {
    filters = parseFilters(query)
    renderList()
    restorePosition(history.state || {})
  }
  if (from) transitionCover(from, visibleCover(previous || next), !!next)
}
root.addEventListener('click', event => {
  const favorite = event.target.closest('[data-favorite]')
  if (favorite) {
    const item = items.find(item => item.id === favorite.dataset.favorite)
    if (item.favorite) state.favorites = state.favorites.filter(id => id !== item.id)
    else state.favorites.push(item.id)
    save()
    syncData()
    if (!current && filters.fav) {
      const slot = [...root.querySelectorAll('.favorite')].indexOf(favorite)
      drawResults(true)
      const buttons = root.querySelectorAll('.favorite')
      const next = buttons[Math.min(slot, buttons.length - 1)] || root.querySelector('.empty button')
      next.focus()
    } else {
      favorite.outerHTML = favoriteButton(item)
      const replacement = root.querySelector(`[data-favorite="${item.id}"]`)
      replacement.focus({ preventScroll: true })
      if (!reducedMotion.matches) replacement.querySelector('svg').animate([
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
  if (!href?.startsWith('#/challenges')) return
  event.preventDefault()
  if (link.hasAttribute('data-return') && history.state?.origin) {
    history.back()
    return
  }
  remember(link)
  const origin = !current && href.startsWith('#/challenges/') ? listURL() : null
  if (location.hash !== href) history.pushState({ origin }, '', href)
  route()
})
document.addEventListener('keydown', event => {
  if (current || event.isComposing || !(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k') return
  event.preventDefault()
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
  state = readState() || state
  applyTheme()
  syncData()
  if (current) renderDetail(current, scene)
  else drawResults()
})
applyTheme()
route()
