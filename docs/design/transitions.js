// 跨页只共享可见的同一题卡。浏览器负责捕获两端的角度、大小、位置。
let transition
function visibleCard(item) {
  const matches = root.querySelectorAll(`.challenge[data-id="${item.id}"]`)
  return [...matches].find(el => {
    const rect = el.getBoundingClientRect()
    return !el.closest('[inert]') && rect.bottom > 70 && rect.top < innerHeight &&
      el.querySelector('img').naturalWidth
  })
}
function assignLayers(el, enabled, compact) {
  if (!el) return
  // 列表行与详情的比例相差很大，只移动图标和底板，文字不随卡框拉伸。
  const surface = compact ? el.querySelector('.art') : el
  surface.style.viewTransitionName = enabled ? 'selected-card' : ''
  el.querySelector('img').style.viewTransitionName = enabled ? 'sculpture' : ''
}
function changePage(item, entering, render) {
  transition?.skipTransition()
  const from = item && !reducedMotion.matches && document.startViewTransition && visibleCard(item)
  if (!from) return render()
  document.documentElement.style.setProperty('--travel',entering ? '520ms' : '420ms')
  const compact = entering ? from.classList.contains('compact') :
    location.hash.startsWith('#/challenges') || location.hash.startsWith('#/account') || history.state?.expanded
  assignLayers(from,true,compact)
  let to
  const active = document.startViewTransition(() => {
    render()
    to = visibleCard(item)
    if (!to) {
      active.skipTransition()
      return
    }
    assignLayers(to,true,compact)
    if (compact) {
      to.querySelector('.info').animate([{ opacity:0 }, { opacity:1 }],
        { duration:180, delay:entering ? 145 : 125, fill:'backwards' })
    }
    if (entering) {
      root.querySelector('.detail-body').animate([
        { opacity:0, translate:'12px 0' }, { opacity:1, translate:'0 0' }
      ], { duration:290, delay:190, easing:'cubic-bezier(.21,.86,.24,1)', fill:'backwards' })
    }
  })
  transition = active
  // 快速反向或返回后原题已被过滤时，浏览器会取消捕获。
  active.ready.catch(error => {
    if (error.name !== 'AbortError') console.error(error)
  })
  active.finished.finally(() => {
    if (transition !== active) return
    assignLayers(from,false,compact)
    assignLayers(to,false,compact)
    transition = null
  })
}
