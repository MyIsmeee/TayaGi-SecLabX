// 同题复用同一件玻璃雕塑，题库将它收为标题旁的小图标。
function card(item, context = 'catalog') {
  const detail = context === 'detail'
  const compact = context === 'catalog' || context === 'public'
  const guest = context === 'public' || context === 'public-home'
  const href = '#/challenges/' + item.id
  const number = String(item.id.charCodeAt(0) - 96).padStart(2, '0')
  const art = `<img src="art/${item.id}.webp" width="640" height="640" alt="" draggable="false">`
  return `<article class="challenge${compact ? ' compact' : ''}" data-id="${item.id}">
    <div class="art">
      ${detail ? art : `<a href="${href}" draggable="false" aria-label="打开${item.title}">${art}</a>`}
      ${compact ? '' : `<span class="serial">SLX / ${number}</span>`}
    </div>
    ${guest ? '' : favoriteButton(item)}
    <div class="info">
      <div class="kind"><span>${item.category}</span>
        <span class="difficulty ${item.difficulty === '简单' ? 'easy' : 'medium'}">${item.difficulty}</span>
      </div>
      ${detail ? `<h1 tabindex="-1">${item.title}</h1>` :
        `<h2><a href="${href}" draggable="false">${item.title}</a></h2>`}
      ${detail ? '' : `<p>${item.summary}</p>`}
      <footer>
        <span class="points">${item.points} 分</span>
        ${guest ? `<span class="public-topic">${item.topic}</span>${icon('arrow-up-right', 16)}` :
          `<span class="people">${item.count} 人解出</span>
           <span class="solution ${item.solved ? 'solved' : ''}">${solveLabel(item)}</span>`}
      </footer>
    </div>
  </article>`
}
function solveLabel(item) {
  return item.solved ? icon('check', 15) + '已解出' : '未解出'
}
function refreshCard(item) {
  root.querySelectorAll(`.challenge[data-id="${item.id}"]`).forEach(el => {
    const status = el.querySelector('.solution')
    if (!status) return
    el.querySelector('.people').textContent = item.count + ' 人解出'
    status.classList.toggle('solved', item.solved)
    status.innerHTML = solveLabel(item)
    const favorite = el.querySelector('.favorite')
    const label = (item.favorite ? '取消收藏' : '收藏') + item.title
    favorite.title = label
    favorite.setAttribute('aria-label', label)
    favorite.setAttribute('aria-pressed', item.favorite)
  })
}
