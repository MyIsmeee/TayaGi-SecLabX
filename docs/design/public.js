// 公开摘要可独立渲染；学员态从这些字段创建自己的题目对象。
const publicItems = [
  { id: 'a', title: '消失的时间戳', category: '取证分析', difficulty: '简单',
    points: 100, baseCount: 284, topic: '时间序列', summary: '从展览记录中还原缺失的时间。' },
  { id: 'b', title: '星轨观测手记', category: '数据分析', difficulty: '中等',
    points: 200, baseCount: 167, topic: '数据处理', summary: '比较观测清晰度，计算累计观测时长。' },
  { id: 'c', title: '纸飞机航线', category: 'Web', difficulty: '简单',
    points: 100, baseCount: 236, topic: '页面结构', summary: '在航线页面的标记中找到目的地。' }
]

function visiblePublicItems() {
  return publicItems.slice(0, Number.isInteger(preview.count) ? Math.max(0, preview.count) : 3)
}

function renderPublic() {
  const featured = visiblePublicItems()
  root.innerHTML = `<section class="catalog public-catalog" aria-labelledby="public-title">
    <div class="public-heading">
      <h1 id="public-title">最新发布</h1>
      <a class="primary" href="#/challenges">进入靶场 ${icon('arrow-up-right', 18)}</a>
    </div>
    <div id="results" class="public-cards">
      ${featured.length ? featured.map(item => card(item, 'public')).join('') :
        '<p class="public-empty">暂无公开题目。已加入的学员可登录查看完整题库。</p>'}
    </div>
    <section id="public-notice" aria-labelledby="notice-title" tabindex="-1">
      <h2 id="notice-title">站点公告</h2>
      <div class="notice-content" aria-live="polite"></div>
    </section>
  </section>`
  renderNotice()
}

function renderNotice() {
  const notice = root.querySelector('#public-notice')
  if (!notice) return
  const refocus = notice.contains(document.activeElement)
  const content = notice.querySelector('.notice-content')
  content.innerHTML = preview.outage
    ? `<p>公告暂时无法加载，你仍可进入靶场。</p>
       <button class="secondary" id="retry-notice">${icon('refresh', 16)}重试</button>`
    : '<p>靶场目前采用邀请制。首次加入请在登录后确认定向邀请，已有资格的学员可直接登录练习。</p>'
  const retry = content.querySelector('#retry-notice')
  if (retry) retry.onclick = () => retryNotice()
  if (refocus) (retry || notice).focus({ preventScroll: true })
}
