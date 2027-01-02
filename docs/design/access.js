// 仅渲染离线示例。身份、邀请和回跳目标均由外层流程提供。
function renderAccess(model) {
  const { page, target, accounts, user, invite, revoked, failure } = model
  const login = page === 'login'
  const name = escapeHTML(user?.name || '')
  const destination = escapeHTML(target)
  const status = invite?.status || 'none'
  const valid = status === 'valid' && user && !user.member
  const joining = page === 'join' && valid
  const notices = {
    expired: ['邀请已过期', '请获取新的邀请后再加入。'],
    used: ['邀请已使用', '这份邀请不能重复使用，请获取新的邀请。'],
    cancelled: ['邀请已撤销', '邀请方已撤销这份邀请，请获取新的邀请。'],
    mismatch: ['邀请与身份不符', '请切换到受邀的示例身份，或为当前身份获取新邀请。'],
    none: ['暂无邀请', '仅受邀学员可加入，请先获取定向邀请。']
  }
  function choice(account) {
    const label = escapeHTML(account.name)
    return `<button data-login="${escapeHTML(account.id)}" class="access-choice">
      <span class="access-avatar" aria-hidden="true">${escapeHTML(account.name.slice(0, 1))}</span>
      <span class="access-person"><strong>${label}</strong>
        <span>${account.member ? '已获准' : account.revoked ? '需重新加入' : '初次加入'}</span>
      </span>
      ${icon('arrow-right', 20)}
    </button>`
  }
  function invitation() {
    const expires = new Date(invite.expiresAt)
    const date = expires.toLocaleString('zh-CN', {
      year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false
    })
    return `<dl class="access-invite">
      <div><dt>${icon('users', 17)}受邀身份</dt><dd>${name}</dd></div>
      <div><dt>${icon('clock', 17)}有效期至</dt><dd><time datetime="${expires.toISOString()}">${date}</time></dd></div>
    </dl>`
  }
  const action = (key, title, glyph) =>
    `<button class="primary" data-access="${key}">${title}${icon(glyph, 18)}</button>`
  function body() {
    if (failure) {
      return `<h1 tabindex="-1">${login ? '登录' : '加入'}未完成</h1>
        <p role="alert">模拟服务暂时不可用。重试后请重新${login ? '选择示例身份' : '确认加入'}。</p>
        ${action('retry', '重试', 'refresh')}`
    }
    if (login) {
      return `<h1 tabindex="-1">登录 SecLabX</h1>
        <p>选择示例身份，完成登录后前往${destination}。</p>
        <div class="access-choices">${accounts.map(choice).join('')}</div>`
    }
    if (joining) {
      return `<h1 tabindex="-1">${revoked ? '重新加入' : '加入'} SecLabX</h1>
        <p>你收到了一份定向邀请，确认加入后前往${destination}。</p>
        ${invitation()}${action('join', '确认加入', 'arrow-right')}`
    }
    const denied = page === 'denied'
    const [title, reason] = revoked && (denied || status === 'none')
      ? ['资格已撤销', '重新加入需要新的定向邀请。']
      : denied ? ['暂无访问权限', '当前身份无法访问此页面，请切换示例身份。']
        : notices[status] || notices.none
    return `<h1 tabindex="-1">${title}</h1>
      <p role="status">${reason}</p>
      ${status === 'expired' && invite.expiresAt ? invitation() : ''}
      ${user && !user.member && !valid && (!denied || revoked) && model.onIssue
        ? action('issue', '模拟收到新邀请', 'send') : ''}`
  }
  root.innerHTML = `<section class="access">
    <div class="access-layout">
      <div class="access-art" aria-hidden="true">
        <div class="pass-back"></div>
        <div class="pass-face">
          <div class="pass-lines"></div>
          <span class="pass-label">TAYAGI <i></i> ACCESS PASS</span>
          <strong>SecLabX</strong>
          <div class="pass-bars"></div>
          <svg class="pass-signal" viewBox="0 0 30 28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <path d="M6 11q2 3 0 6M11 8q4 6 0 12M16 5q6 9 0 18M21 2q8 12 0 24"/>
          </svg>
          <img src="art/a.webp" alt="" draggable="false">
        </div>
      </div>
      <div class="access-actions">
        <div class="access-caption">本地演示${user && !login && !joining ? ' · 示例身份 ' + name : ''}</div>
        ${body()}
        <div class="access-links">
          <a href="#/">${icon('arrow-left', 16)}返回首页</a>
          ${login ? '' : '<button data-access="switch">切换示例身份</button>'}
        </div>
      </div>
    </div>
  </section>`
  root.querySelectorAll('[data-login]').forEach((button, index) => {
    button.onclick = () => model.onLogin(accounts[index].id)
  })
  const handlers = { join: model.onJoin, retry: model.onRetry, switch: model.onSwitch, issue: model.onIssue }
  root.querySelectorAll('[data-access]').forEach(button => {
    button.onclick = () => handlers[button.dataset.access]()
  })
  const scene = root.querySelector('.access')
  const art = scene.querySelector('.access-art')
  scene.onpointermove = event => {
    if (reducedMotion.matches) return
    art.style.setProperty('--ax', 2 * event.clientX / innerWidth - 1)
    art.style.setProperty('--ay', 2 * event.clientY / innerHeight - 1)
  }
  scene.onpointerleave = () => {
    art.style.removeProperty('--ax')
    art.style.removeProperty('--ay')
  }
}
