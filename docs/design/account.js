const accountTabs = [
  ['profile', '个人资料', 'users'],
  ['security', '安全设置', 'sliders'],
  ['solved', '已解题目', 'check'],
  ['favorites', '我的收藏', 'bookmark']
]

function accountLayout(user) {
  root.innerHTML = `<section class="account-page wrap">
    <h1 tabindex="-1">账户中心</h1>
    <div class="account-layout">
      <aside>
        <div class="account-pass" aria-hidden="true">
          <div class="pass-face">
            <div class="pass-lines"></div>
            <span class="pass-label">TAYAGI <i></i> ACCESS PASS</span>
            <strong>SecLabX</strong>
            <span class="pass-holder">${escapeHTML(user.name)}</span>
            <img src="art/a.webp" alt="" draggable="false">
          </div>
        </div>
        <nav aria-label="账户中心" class="account-menu">
          ${accountTabs.map(([tab,label,glyph]) => `
            <a href="#/account${tab === 'profile' ? '' : '?tab=' + tab}" data-tab="${tab}">
              ${icon(glyph)}${label}${tab === 'solved' || tab === 'favorites' ? '<span></span>' : ''}
            </a>`).join('')}
        </nav>
      </aside>
      <div class="account-content"></div>
    </div>
  </section>`
  const pass = root.querySelector('.account-pass')
  pass.onpointermove = event => {
    if (reducedMotion.matches) return
    const box = pass.getBoundingClientRect()
    pass.style.setProperty('--ax', 2 * (event.clientX - box.left) / box.width - 1)
    pass.style.setProperty('--ay', 2 * (event.clientY - box.top) / box.height - 1)
  }
  pass.onpointerleave = () => {
    pass.style.removeProperty('--ax')
    pass.style.removeProperty('--ay')
  }
}

function profilePanel(user) {
  return `<div class="account-panel">
    <div class="account-identity">
      <span class="access-avatar ${user.id === 'zhou' ? 'hue-2' : ''}" aria-hidden="true">${escapeHTML(user.name[0])}</span>
      <strong>${escapeHTML(user.name)}</strong>
      <span>示例身份</span>
    </div>
    <dl>
      <div><dt>登录方式</dt><dd>Aegis 统一登录（模拟）</dd></div>
      <div><dt>本站资格</dt><dd class="solved">${icon('check',16)}已获准</dd></div>
      <div><dt>本站角色</dt><dd>${canAdmin() ? '学员、本站管理员' : '学员'}</dd></div>
    </dl>
    <div class="account-actions">
      <a class="secondary" href="#/account?tab=security">安全设置${icon('chevron-right',16)}</a>
      ${canAdmin() ? `<a class="primary" href="#/admin">本站管理${icon('arrow-right',16)}</a>` : ''}
    </div>
  </div>`
}

function securityPanel() {
  return `<div class="account-panel">
    <h3>Aegis 账户安全</h3>
    <p>本地演示未连接 Aegis，无法查看或修改真实设置。</p>
    <details>
      <summary>登录与验证${icon('chevron-down',16)}</summary>
      <p>请在 Aegis 账户中管理登录方式和身份验证。SecLabX 不保存密码。</p>
    </details>
    <details>
      <summary>设备与会话${icon('chevron-down',16)}</summary>
      <p>如需查看登录设备或结束其他设备上的会话，请前往 Aegis。</p>
    </details>
  </div>
  <div class="account-panel">
    <h3>当前登录</h3>
    <p>${volatile ? '本页退出后' : '此浏览器的其他 SecLabX 标签页会一并退出'}，已解记录和收藏会保留。</p>
    <button class="primary" id="account-logout">退出登录</button>
  </div>`
}

function renderAccount(query, saved = {}) {
  const requested = new URLSearchParams(query).get('tab')
  const selected = accountTabs.find(entry => entry[0] === requested) || accountTabs[0]
  const [tab,label] = selected
  const user = accounts.find(a => a.id === membership.active)
  document.title = label + ' · 账户中心 · SecLabX'
  filters = {...defaults}
  const initial = !root.querySelector('.account-page')
  if (initial) accountLayout(user)
  const menu = root.querySelector('.account-menu')
  menu.style.setProperty('--selected',accountTabs.indexOf(selected))
  menu.querySelector('[aria-current]')?.removeAttribute('aria-current')
  menu.querySelector(`[data-tab="${tab}"]`).setAttribute('aria-current','page')
  const content = root.querySelector('.account-content')
  content.innerHTML = `<section aria-labelledby="account-title">
    <h2 id="account-title" tabindex="-1">${label}</h2>
    ${tab === 'profile' ? profilePanel(user) : tab === 'security' ? securityPanel()
      : `<div id="results" data-records="${tab}"></div>`}
  </section>`
  if (tab === 'security') root.querySelector('#account-logout').onclick = () => leaveAccount('#/')
  refreshAccount()
  if (saved.id) return restorePosition(saved)
  if (saved.y !== undefined) restorePosition(saved)
  const focus = menu.contains(document.activeElement) || saved.y !== undefined
    ? menu.querySelector('[aria-current]') : root.querySelector(initial ? 'h1' : '#account-title')
  focus.focus({preventScroll:true})
}

function refreshAccount(favorite) {
  for (const key of ['solved','favorites']) {
    root.querySelector(`.account-menu [data-tab="${key}"] span`).textContent = state[key].length
  }
  const results = root.querySelector('#results')
  if (!results) return
  const solved = results.dataset.records === 'solved'
  const records = items.filter(item => solved ? item.solved : item.favorite)
  const position = listFocus(favorite || document.activeElement)
  if (!records.length) {
    if (results.classList.contains('empty')) return
    results.className = 'empty'
    results.innerHTML = `${icon(solved ? 'layers' : 'bookmark',32)}
      <h2>${solved ? '还没有解出题目' : '还没有收藏题目'}</h2>
      <p>${solved ? '完成一道题后，可以在这里查看解出记录。' : '点击题卡上的书签，即可在这里找到它。'}</p>
      <a class="primary" href="#/challenges">浏览全部题目</a>`
    if (position.id) results.querySelector('a').focus()
    return
  }
  const oldCards = [...results.querySelectorAll('article')]
  if (oldCards.length === records.length && oldCards.every((el,i) => el.dataset.id === records[i].id)) {
    records.forEach(refreshCard)
    if (favorite && !reducedMotion.matches) {
      favorite.querySelector('svg').animate([{scale:1},{scale:1.22},{scale:1}],{duration:240})
    }
  } else {
    const emptyFocused = results.querySelector('.primary:focus')
    results.className = 'grid'
    results.innerHTML = records.map(item => card(item)).join('')
    if (emptyFocused) results.querySelector('h2 a').focus()
    else restoreListFocus(position)
  }
  if (solved) {
    results.querySelectorAll('.points').forEach((el,i) => {
      el.textContent = `实得 ${state.awards[records[i].id]} 分`
    })
  }
}
