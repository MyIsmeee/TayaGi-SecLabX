const app = document.querySelector('#app')
const notice = document.querySelector('#notice')
const routes = { bank: '题库训练', stars: '我的收藏', progress: '个人中心' }
const defaults = () => ({ category: '', level: '', status: '', keyword: '' })
const filters = { bank: defaults(), stars: defaults() }
const drafts = new Map()
let data, page, current, busy = false, timer
let mode = 'cards'
const shapes = {
  star: 'M12 3 15 9 22 10 17 15 18 22 12 18.5 6 22 7 15 2 10 9 9Z',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  list: 'M4 5h16M4 12h16M4 19h16',
  find: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM15 15l6 6',
  电子取证: 'M3 4h18v14H3zM8 21h8M12 18v3M7 9l2 2-2 2M12 13h4',
  应急响应: 'M13 2 4 14h7l-1 8 10-13h-8Z',
  等保: 'M12 2 3 6v5q0 7 9 11 9-4 9-11V6ZM8 12l3 3 5-6',
  杂项: 'M12 2 2 7l10 5 10-5ZM2 12l10 5 10-5M2 17l10 5 10-5',
  file: 'M5 2h9l5 5v15H5zM14 2v6h5M9 12h6M9 16h5',
  download: 'M12 3v12m-5-5 5 5 5-5M3 16v5h18v-5',
  arrow: 'M4 12h16m-6-6 6 6-6 6'
}
const icon = name => `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${shapes[name]}"/></svg>`
const html = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;')
const link = item => `#${page}/${item.id}`
const star = item => `<button class="star" data-star="${item.id}" aria-pressed="${item.favorite}" aria-label="收藏${item.title}">${icon('star')}</button>`
const categories = ['电子取证', '应急响应', '等保', '杂项']
const badge = item => `<span class="mark tone${categories.indexOf(item.category)}">${icon(item.category)}</span>`
function message(text) {
  clearTimeout(timer)
  notice.textContent = text
  timer = setTimeout(() => { notice.textContent = '' }, 3000)
}
async function request(url, body) {
  const response = await fetch('/api/' + url, body ? {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
  } : {})
  const result = await response.json()
  if (!response.ok) throw Error(result.error)
  return result
}

function card(item) {
  return `<article class="card">
    <div class="row">${badge(item)}<span>${item.category}</span><span class="level">${item.level}</span>${star(item)}</div>
    <h2><a href="${link(item)}">${item.title}</a></h2>
    <p>${item.intro}</p>
    <div class="meta"><b>${item.total} 分</b><span>${item.tag}</span>
      <strong>${item.complete ? '已完成' : item.solved + ' / ' + item.questions.length + ' 问'} ${icon('arrow')}</strong>
    </div></article>`
}

function results() {
  const f = filters[page]
  const pool = data.cases.filter(c => page !== 'stars' || c.favorite)
  const items = pool.filter(c => (!f.category || f.category === c.category) &&
    (!f.level || f.level === c.level) && (!f.status || (f.status === '已完成') === c.complete) &&
    [c.title, c.tag, c.category, c.intro].join(' ').toLowerCase().includes(f.keyword.trim().toLowerCase()))
  document.querySelector('#count').textContent = items.length
  const view = document.querySelector('#results')
  view.className = mode
  view.innerHTML = items.map(card).join('') || (pool.length
    ? '<div class="empty">没有符合条件的题目 <button data-clear>清空筛选</button></div>'
    : '<div class="empty">还没有收藏题目 <a href="#bank">返回题库</a></div>')
}
function library() {
  const f = filters[page]
  const options = (key, label, values) => `<div class="filter"><b>${label}</b><div>${['', ...values].map(v =>
    `<button data-filter="${key}" data-value="${v}" aria-pressed="${f[key] === v}">${v || '全部'}</button>`).join('')}</div></div>`
  const resume = data.recent.map(e => data.cases.find(c => c.id === e.caseId && !c.complete)).find(Boolean)
  app.innerHTML = `<section class="hero"><div class="eyebrow">SECLABX &nbsp; / &nbsp; ${page === 'bank' ? 'PRACTICE' : 'SAVED'}</div>
    <h1>${routes[page]}</h1>
    ${resume ? `<a href="${link(resume)}">继续练习 · ${resume.title} ${icon('arrow')}</a>` :
    `<div>已完成 <b>${data.completed} / ${data.cases.length}</b> 案例　 ·　累计 <b>${data.score}</b> 分</div>`}
    </section>
    <section class="panel filters">${options('category', '方向', categories)}
      ${options('level', '难度', ['简单', '中等'])}${options('status', '状态', ['未完成', '已完成'])}
    </section>
    <div class="tools row"><h2>练习案例 <small id="count" aria-live="polite"></small></h2>
      <label class="search">${icon('find')}<input type="search" aria-label="搜索题目或标签" placeholder="搜索题目或标签" value="${html(f.keyword)}"></label>
      ${['cards', 'list'].map((m,i) => `<button aria-label="${i ? '列表' : '卡片'}视图" data-mode="${m}" aria-pressed="${mode === m}">${icon(i ? 'list' : 'grid')}</button>`).join('')}
    </div><section id="results"></section>`
  results()
}

function practice(item) {
  const rows = item.rows.map((row, i) => {
    const cell = i ? 'td' : 'th'
    return `<tr>${row.map(value => `<${cell}>${value}</${cell}>`).join('')}</tr>`
  }).join('')
  app.innerHTML = `<a class="back" href="#${page}">← 返回${routes[page]}</a>
    <div class="case-title row">${badge(item)}<h1>${item.title}</h1>${star(item)}</div>
    <div class="sub">${item.category}　 /　 ${item.tag}　 /　 ${item.level}　 /　 ${item.total} 分</div>
    <div class="workspace"><section class="panel material"><h2>案例说明</h2><p>${item.intro}</p>
      <div class="row file">${icon('file')}<b>${item.file}</b><button data-download>${icon('download')} 下载 CSV</button></div>
      <div class="sheet"><table>${rows}</table></div>
      <p class="note">本案例使用虚构数据，所有小问共用这份材料。</p>
    </section><section class="panel work">
      <div class="row"><h2>答题进度</h2><b>${item.solved} / ${item.questions.length} 问　 ·　 ${item.score} 分</b></div>
      <progress value="${item.solved}" max="${item.questions.length}" aria-label="答题进度"></progress>
      ${item.questions.map((q, i) => `<section class="question ${q.state}">
        <div class="row"><strong>${String(i + 1).padStart(2, '0')}</strong><b>${q.points} 分</b>
        <span>${({done:'已答对',current:'作答中',locked:'完成上一问后解锁'})[q.state]}</span></div>
        <h3>${q.prompt}</h3>
        ${q.state === 'current' ? `<form data-id="${q.id}">
          <label>答案格式　${q.format}<input name="answer" aria-label="第${i+1}问答案" placeholder="输入你的答案" autocomplete="off" required maxlength="200" value="${html(drafts.get(item.id + '/' + q.id) || '')}"></label>
          <span role="alert"></span><button class="primary">提交答案 ${icon('arrow')}</button></form>` : ''}
      </section>`).join('')}
      ${item.complete ? '<div class="complete" tabindex="-1">本案已完成　<a href="#progress">查看个人进度 →</a></div>' : ''}
    </section></div>`
}
function progress() {
  app.innerHTML = `<h1>个人中心</h1>
    <section class="panel stats">${[['完成案例', data.completed], ['累计得分', data.score], ['答对小问', data.correct], ['正确率', data.accuracy === null ? '暂无记录' : data.accuracy + '%']].map(([k,v]) => `<div>${k}<strong>${v}</strong></div>`).join('')}</section>
    <section class="panel history"><h2>最近作答</h2>
    ${data.recent.map(e => {
      const item = data.cases.find(c => c.id === e.caseId)
      return `<a class="row" href="${link(item)}"><span>${item.title} · 第 ${item.questions.findIndex(q => q.id === e.questionId) + 1} 问</span>
        <b>${e.correct ? '+' + e.points + ' 分' : '未答对'}</b><time>${new Date(e.time).toLocaleString('zh-CN', {hour12:false})}</time></a>`
    }).join('') || '<p>暂无答题记录，<a href="#bank">去题库练习 →</a></p>'}</section>`
}
function render() {
  const [route, id] = location.hash.slice(1).split('/')
  page = Object.hasOwn(routes, route) ? route : 'bank'
  current = data.cases.find(c => c.id === id)
  document.title = (current?.title || routes[page]) + ' · TayaGi SecLabX'
  document.querySelectorAll('nav a').forEach(a => a.setAttribute('aria-current', a.hash === '#' + page ? 'page' : 'false'))
  if (current) practice(current)
  else if (page === 'progress') progress()
  else library()
}

app.addEventListener('input', ({target}) => {
  if (target.type === 'search') { filters[page].keyword = target.value; results() }
  if (target.name === 'answer') drafts.set(current.id + '/' + target.form.dataset.id, target.value)
})
app.addEventListener('click', async event => {
  const button = event.target.closest('button')
  if (!button) return
  const { filter, value, mode: layout, star: id, download, clear } = button.dataset
  if (download !== undefined) {
    const csv = current.rows.map(row => row.map(v => '"' + v.replaceAll('"', '""') + '"').join(',')).join('\r\n')
    const anchor = document.createElement('a')
    anchor.href = URL.createObjectURL(new Blob(['\uFEFF', csv], {type:'text/csv;charset=utf-8'}))
    anchor.download = current.file + '.csv'
    anchor.click()
    setTimeout(() => URL.revokeObjectURL(anchor.href), 1000)
  } else if (id && !busy) {
    busy = true
    try {
      const value = !data.cases.find(c => c.id === id).favorite
      data = await request('favorite', {caseId:id, value})
      render()
      message(value ? '已加入收藏' : '已取消收藏')
      app.querySelector(`[data-star="${id}"]`)?.focus({preventScroll:true})
    } catch (error) { message(error.message) } finally { busy = false }
  } else if (filter || layout || clear !== undefined) {
    if (filter) filters[page][filter] = value
    if (layout) mode = layout
    if (clear !== undefined) filters[page] = defaults()
    render()
    app.querySelector(`[data-filter="${filter}"][aria-pressed=true], [data-mode="${layout}"]`)?.focus({preventScroll:true})
  }
})
app.addEventListener('submit', async event => {
  event.preventDefault()
  if (busy) return
  const form = event.target
  const caseId = current.id, questionId = form.dataset.id, answer = form.elements.answer.value.trim()
  const errorLine = form.querySelector('[role=alert]')
  if (!answer) { errorLine.textContent = '请先填写答案'; return }
  busy = true
  form.querySelector('button').disabled = true
  try {
    data = await request('attempts', {caseId, questionId, answer})
    if (data.status !== 'wrong') drafts.delete(caseId + '/' + questionId)
    render()
    if (current?.id !== caseId) return
    if (data.status === 'wrong') {
      app.querySelector('[role=alert]').textContent = '答案不正确，请核对材料后重试。'
      app.querySelector('input').select()
    } else {
      message(data.status === 'correct' ? '回答正确，进度已保存' : '练习状态已更新')
      app.querySelector('input, .complete')?.focus()
    }
  } catch (error) { errorLine.textContent = error.message }
  finally { busy = false; form.querySelector('button').disabled = false }
})

try {
  data = await request('practice')
  render()
  window.addEventListener('hashchange', () => { render(); app.focus(); window.scrollTo(0,0) })
} catch (error) { app.textContent = '加载失败，请刷新页面。' }
