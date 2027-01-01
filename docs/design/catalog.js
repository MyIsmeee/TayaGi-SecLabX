function select(key, label, glyph) {
  return `<label class="chooser">${icon(glyph, 16)}
    <select aria-label="${label}" data-select="${key}">${choices[key].map(value =>
      `<option ${filters[key] === value ? 'selected' : ''}>${value}</option>`).join('')}</select>
    ${icon('chevron-down', 15)}</label>`
}
function renderList() {
  root.innerHTML = `<section class="catalog" aria-label="靶场">
    <div class="filters">
      <div class="filter-line">
        <h1 id="catalog-title" tabindex="-1">全部靶场</h1>
        <span class="total" role="status"></span>
        <div class="segments" role="group" aria-label="解出状态">
          ${choices.status.map(status => `<button data-status="${status}">${status}</button>`).join('')}
        </div>
        <div class="query">${icon('search', 18)}
          <input type="text" id="query" placeholder="搜索题目、知识点" aria-label="搜索题目、知识点" maxlength="80" autocomplete="off">
          <kbd>Ctrl K</kbd><button class="square" id="clear" aria-label="清空搜索">${icon('clear', 16)}</button>
        </div>
        <div class="views" role="group" aria-label="题目视图">
          ${choices.view.map(view => `<button class="square" data-view="${view}"
            aria-label="${view === 'grid' ? '卡片视图' : '列表视图'}">${icon(view, 17)}</button>`).join('')}
        </div>
      </div>
      <div class="filter-line options">
        <div class="categories" role="group" aria-label="题目方向">${choices.category.map(category =>
          `<button data-category="${category}">${category === defaults.category ? '全部' : category}
            <span>${items.filter(item => category === defaults.category || item.category === category).length}</span></button>`
        ).join('')}</div>
        ${select('difficulty', '难度', 'signal')}${select('topic', '专题', 'tag')}${select('sort', '排序', 'sort')}
      </div>
    </div>
    <div id="results"></div>
    <nav class="pages" aria-label="分页"></nav>
  </section>`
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

function matches() {
  const { category, status, fav, q, difficulty, topic, sort } = filters
  const keyword = q.trim().toLowerCase()
  const result = items.filter(item =>
    (category === defaults.category || category === item.category) &&
    (status === defaults.status || (status === '已解出') === item.solved) &&
    (!fav || item.favorite) &&
    (difficulty === defaults.difficulty || difficulty === item.difficulty) &&
    (topic === defaults.topic || topic === item.topic) &&
    (!keyword || [item.title, item.topic, item.category, item.summary].join(' ').toLowerCase().includes(keyword)))
  if (sort === '解出人数最多') result.sort((a, b) => b.count - a.count)
  if (sort === '分值从高到低') result.sort((a, b) => b.points - a.points)
  if (sort === '分值从低到高') result.sort((a, b) => a.points - b.points)
  return result
}

function pagination(current, total) {
  if (total < 2) return ''
  const button = (n, label = `第 ${n} 页`, content = n) =>
    `<button data-page="${n}" aria-label="${label}" ${n === current ? 'aria-current="page"' : ''}
      ${n < 1 || n > total ? 'disabled' : ''}>${content}</button>`
  // 最多七个页码位。首尾常驻，靠近两端时用邻页补足中间区间。
  const gap = '<span aria-hidden="true">…</span>'
  const first = total <= 7 || current <= 4 ? 1 : Math.min(current - 1, total - 4)
  const last = total <= 7 || current >= total - 3 ? total : Math.max(current + 1, 5)
  return button(current - 1, '上一页', icon('chevron-left')) +
    (first > 1 ? button(1) + gap : '') +
    Array.from({ length: last - first + 1 }, (_, i) => button(first + i)).join('') +
    (last < total ? gap + button(total) : '') +
    button(current + 1, '下一页', icon('chevron-right'))
}

function drawResults(moveCards = false) {
  const previous = new Map()
  if (moveCards && !reducedMotion.matches) {
    root.querySelectorAll('#results .challenge').forEach(el => previous.set(el.dataset.id, el.getBoundingClientRect()))
  }
  for (const key of ['category', 'status', 'view']) {
    root.querySelectorAll('[data-' + key + ']').forEach(button =>
      button.setAttribute('aria-pressed', filters[key] === button.dataset[key]))
  }
  root.querySelector('#catalog-title').textContent = filters.fav ? '我的收藏' : '全部靶场'
  if (!home) setNav(filters.fav ? 2 : 1)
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
      empty('bookmark', '还没有收藏题目', '点击题卡上的书签，即可在这里找到它。', '浏览全部题目', () => resetFilters(''))
    } else {
      empty('search', '没有找到匹配的题目', '试试其他关键词，或放宽筛选条件。', '清空筛选', () => resetFilters(filters.fav))
    }
  } else {
    results.className = filters.view
    results.innerHTML = all.slice(offset, offset + pageSize).map(item => card(item)).join('')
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
    root.querySelector('.pages').innerHTML = pagination(filters.page, pages)
  }
  if (!home) history.replaceState(history.state, '', listURL())
}

function empty(glyph, title, hint, action, run) {
  const results = root.querySelector('#results')
  results.className = 'empty'
  results.innerHTML = `${icon(glyph, 32)}<h2>${title}</h2><p>${hint}</p><button class="primary">${action}</button>`
  results.querySelector('button').onclick = run
}
function resetFilters(fav) {
  change({ ...defaults, fav, view: filters.view })
  for (const select of root.querySelectorAll('[data-select]')) select.value = filters[select.dataset.select]
  const query = root.querySelector('#query')
  query.value = ''
  query.focus()
}
function change(patch, replace = false) {
  if (Object.entries(patch).every(([key, value]) => filters[key] === value)) return
  const preserve = 'view' in patch || 'page' in patch
  if (home) leaveStory()
  if (!replace) remember()
  filters = { ...filters, ...(!preserve && { page: 1 }), ...patch }
  // 搜索替换当前记录，丢弃原结果的焦点和滚动位置。
  if (replace) history.replaceState({}, '', listURL())
  else history.pushState({}, '', listURL())
  drawResults(!preserve)
}
