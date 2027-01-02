// 只读查看离线示例。角色模拟留在预览设置，控制台身份不参与本站授权。
function renderAdmin() {
  if (!canAdmin()) return showAccess('denied')
  const operator = accounts.find(a => a.id === membership.active)
  const invitationLabels = {
    valid:'待确认', expired:'已过期', used:'已使用', cancelled:'已撤销', mismatch:'身份不符', none:'—'
  }
  root.innerHTML = `<section class="admin wrap">
    <div class="admin-banner">
      <div class="admin-art" aria-hidden="true"><img src="art/k.webp" alt="" draggable="false"></div>
      <h1 tabindex="-1">本站管理</h1>
      <p>${escapeHTML(operator.name)} · 本站管理员</p>
      <a class="primary" href="#/account">${icon('arrow-left',16)}返回账户中心</a>
    </div>
    <div class="admin-head">
      <h2 id="access-heading">学员准入</h2>
      <div class="segments" role="group" aria-label="筛选加入状态">
        <button data-access-filter="all" aria-pressed="true">全部</button>
        <button data-access-filter="joined" aria-pressed="false">已加入</button>
        <button data-access-filter="outside" aria-pressed="false">未加入</button>
      </div>
    </div>
    <div class="rank-sheet">
      <table aria-labelledby="access-heading">
        <thead><tr><th scope="col">示例身份</th><th scope="col">本站资格</th>
          <th scope="col">本站角色</th><th scope="col">定向邀请</th><th scope="col">邀请到期时间</th></tr></thead>
        <tbody></tbody>
      </table>
    </div>
    <p class="admin-note">本地只读预览。Aegis 管理账号、设备和会话，控制台身份不会自动获得本站管理权限。</p>
  </section>`
  const filters = root.querySelectorAll('[data-access-filter]')
  function draw(filter) {
    for (const button of filters) button.setAttribute('aria-pressed', button.dataset.accessFilter === filter)
    const visible = accounts.filter(({id}) => filter === 'all' || membership[id].member === (filter === 'joined'))
    root.querySelector('tbody').innerHTML = visible.map(({id,name}) => {
      const {member,revoked} = membership[id]
      const invite = invitationFor(id)
      const date = new Date(invite.expiresAt)
      const expires = ['valid','expired'].includes(invite.status)
        ? `<time datetime="${date.toISOString()}">${date.toLocaleString('zh-CN', {
          year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false
        })}</time>` : '—'
      return `<tr>
        <th scope="row">
          <span class="rank-avatar hue-${id === 'lin' ? 0 : 2}" aria-hidden="true">${escapeHTML(name[0])}</span>${escapeHTML(name)}
          ${id === operator.id ? '<span class="my-label">我</span>' : ''}
        </th>
        <td>${member ? '<span class="admin-member">已加入</span>' : revoked ? '已撤销' : '未加入'}</td>
        <td>${canAdmin(id) ? '学员、管理员' : member ? '学员' : '—'}</td>
        <td>${invitationLabels[invite.status] || '—'}</td><td>${expires}</td>
      </tr>`
    }).join('') || '<tr><td colspan="5">暂无符合条件的示例身份</td></tr>'
  }
  for (const button of filters) button.onclick = () => draw(button.dataset.accessFilter)
  draw('all')
  root.querySelector('h1').focus({preventScroll:true})
}
