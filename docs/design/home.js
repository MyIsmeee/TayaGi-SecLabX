function heroMarkup(featured, guest) {
  const multiple = featured.length > 1
  return `<div class="story">
    <div class="hero">
      <div class="atmosphere">
        <svg class="refraction" viewBox="0 0 1600 850" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="prism" x1="0" y1=".4" x2="1" y2=".5">
              <stop stop-color="#bac5ff" stop-opacity="0"/>
              <stop offset=".28" stop-color="#e3f6ff" stop-opacity=".5"/>
              <stop offset=".44" stop-color="#99d5ff"/>
              <stop offset=".6" stop-color="#a891ff"/>
              <stop offset=".77" stop-color="#fff"/>
              <stop offset="1" stop-color="#b2dfff" stop-opacity=".15"/>
            </linearGradient>
          </defs>
          <path d="M-80 760 Q700 918 1700 -30 Q774 854 -80 760" fill="url(#prism)" opacity=".48"/>
          <path d="M90 842 Q880 690 1690 35 Q1030 667 90 842" fill="url(#prism)" opacity=".28"/>
          <path d="M0 823 Q840 738 1660 51" stroke="url(#prism)" stroke-width="3" fill="none"/>
          <path d="M45 832 Q833 754 1620 73" stroke="url(#prism)" stroke-width="1.5" fill="none"/>
          <path d="M280 894 Q1020 496 1680 54 Q1038 517 280 894" fill="url(#prism)" opacity=".22"/>
        </svg>
      </div>
      <div class="composition">
        <div class="intro">
          <div class="eyebrow">TAYAGI <i></i> CYBER RANGE</div>
          <h1>SecLabX</h1>
          <p>网络安全综合靶场</p>
          <a class="launch" href="#/challenges">进入靶场 ${icon('arrow-up-right',20)}</a>
          ${guest ? `<button class="show-notice" aria-controls="public-notice">查看公告 ${icon('chevron-down',16)}</button>` : ''}
        </div>
        <section id="deck" ${multiple ? 'tabindex="0" aria-label="最新发布，左右拖动或用方向键翻页"' : 'aria-label="最新发布"'}>
          ${featured.length ? featured.map(item => card(item,guest ? 'public-home' : 'home')).join('') :
            '<img class="static-cover" src="art/a.webp" alt="" draggable="false">'}
        </section>
        ${multiple ? `<div class="edge">
          <div class="index" aria-live="polite"></div>
          <div class="dots" role="group" aria-label="选择题卡">
            ${featured.map((item,i) => `<button aria-label="第 ${i+1} 张，${item.title}"></button>`).join('')}
          </div>
          <div class="arrows">
            <button aria-label="上一张题卡">${icon('arrow-left',19)}</button>
            <button aria-label="下一张题卡">${icon('arrow-right',19)}</button>
          </div>
        </div>` : ''}
      </div>
    </div>
  </div>`
}

// 沿同一条轨迹展开与收回。相位取自实际滚动距离，只有首屏可见题卡参与。
function mountHome(initial) {
  const guest = !canPractice()
  const featured = guest ? visiblePublicItems() : items.slice(0,3)
  root.insertAdjacentHTML('afterbegin', heroMarkup(featured, guest))
  const story = root.querySelector('.story')
  const hero = story.querySelector('.hero')
  const stage = story.querySelector('#deck')
  const dots = [...story.querySelectorAll('.dots button')]
  const cards = [...stage.querySelectorAll('.challenge')]
  const catalog = root.querySelector('.catalog')
  const targets = cards.map(el => catalog.querySelector(`[data-id="${el.dataset.id}"]`))
  const controller = new AbortController()
  const {signal} = controller
  const deck = createDeck({stage, cards, initial, reduced: reducedMotion, onChange(index) {
    story.querySelector('.index').innerHTML = `<b>0${index+1} / 0${featured.length}</b>${featured[index].title}`
    dots.forEach((dot,i) => dot.setAttribute('aria-pressed',i === index))
  }})
  dots.forEach((dot,i) => { dot.onclick = () => deck.go(i) })
  story.querySelectorAll('.arrows button').forEach((button,i) => {
    button.onclick = () => deck.turn(i ? 1 : -1)
  })

  const clamp = x => Math.min(1, Math.max(0,x))
  let extent, paths, previous, frame, snapTimer, tween, destination
  function measure() {
    extent = story.offsetHeight
    catalog.style.transform = ''
    cards.forEach(el => el.classList.remove('spreading','compact'))
    const stageRect = stage.getBoundingClientRect()
    paths = cards.map((el,i) => {
      const tile = targets[i]?.querySelector('.art')
      if (!tile?.isConnected) return null
      const dest = targets[i].getBoundingClientRect()
      const matrix = new DOMMatrix(getComputedStyle(el).transform)
      return {
        x: stageRect.x + el.offsetLeft,
        y: stageRect.y + el.offsetTop,
        destX: dest.x + dest.width/2, destY: dest.y + scrollY - extent + dest.height/2,
        width: el.offsetWidth, height: el.offsetHeight, art: el.querySelector('.art').offsetHeight,
        destWidth:dest.width, destHeight:dest.height,
        tileSize:tile.offsetWidth, tileLeft:tile.offsetLeft, tileTop:tile.offsetTop,
        x0:matrix.e, y0:matrix.f, scale: Math.hypot(matrix.a,matrix.b),
        angle: Math.atan2(matrix.b,matrix.a)
      }
    })
  }
  function draw() {
    // 浏览器缩放下 scrollY 可落在非整数像素，末段容许一像素舍入。
    const p = scrollY >= extent - 1 ? 1 : clamp(scrollY/extent)
    if (previous === p) return
    if (!previous && p > 0) measure()
    previous = p
    const amount = reducedMotion.matches ? Number(p > .5) : p
    const open = amount > .999
    const fade = clamp((amount-.51)/.46)
    const landing = clamp((amount-.94)/.058)
    hero.style.visibility = open ? 'hidden' : ''
    hero.inert = amount > .08
    catalog.inert = !open
    catalog.style.opacity = fade
    catalog.style.transform = open || !p ? '' : `translateY(${scrollY-extent}px)`
    hero.style.setProperty('--fade',1-fade)
    hero.style.setProperty('--intro',1-clamp(amount*2.45))
    hero.style.setProperty('--release',amount)
    setNav(open && !guest ? 1 : 0)
    cards.forEach((el,i) => {
      const start = paths[i]
      if (!start) {
        el.style.opacity = 1-fade
        return
      }
      targets[i].style.opacity = landing
      el.classList.toggle('spreading', amount > 0)
      if (!amount) {
        el.classList.remove('compact')
        return
      }
      const local = clamp((amount - .045*i)/.91)
      const t = local * local * (3 - 2*local)
      const interpolate = (a,b) => a + (b-a)*t
      const x = interpolate(start.x0,start.destX-start.x)
      const y = interpolate(start.y0,start.destY-start.y) - Math.sin(t*Math.PI)*(26+i*12)
      const transform = `translate(${x}px,${y}px) rotate(${start.angle*(1-t)}rad) scale(${interpolate(start.scale,1)})`
      el.style.setProperty('--w',interpolate(start.width,start.destWidth)+'px')
      // 先收起封面，再沿卡片左上角落到同题图标，给文字切换留出空间。
      const shrink = clamp((t-.15)/.56)
      const tile = shrink*shrink*(3-2*shrink)
      const compact = t >= .63
      el.classList.toggle('compact',compact)
      el.style.setProperty('--tile-x',start.tileLeft*tile+'px')
      el.style.setProperty('--tile-y',start.tileTop*tile+'px')
      el.style.setProperty('--tile-w',interpolate(start.width,start.destWidth)*(1-tile)+start.tileSize*tile+'px')
      const heightProgress = Math.max(tile,t)
      el.style.setProperty('--h',start.height*(1-heightProgress)+start.destHeight*heightProgress+'px')
      el.style.setProperty('--tile-h',start.art*(1-heightProgress)+start.tileSize*heightProgress+'px')
      el.style.setProperty('--shrink',tile)
      el.style.setProperty('--placement',transform)
      el.style.setProperty('--reveal',compact ? clamp((t-.63)/.19) : clamp((.63-t)/.32))
      el.style.setProperty('--veil',1-landing)
    })
  }
  function tweenTo(end, done) {
    cancelAnimationFrame(tween)
    clearTimeout(snapTimer)
    destination = { expand: end !== 0, done }
    const y = scrollY, start = performance.now()
    const ms = reducedMotion.matches ? 0 : 740*Math.min(1,Math.abs(y-end)/extent)**.6
    function tick(time) {
      const t = ms ? clamp((time-start)/ms) : 1
      window.scrollTo(0, y+(end-y)*(1-(1-t)**3))
      draw()
      if (t < 1) tween = requestAnimationFrame(tick)
      else {
        tween = 0
        destination = null
        done?.()
      }
    }
    tween = requestAnimationFrame(tick)
  }
  let lastY = scrollY
  window.addEventListener('scroll', () => {
    const downward = scrollY > lastY
    lastY = scrollY
    draw()
    clearTimeout(snapTimer)
    if (!tween && previous > 0 && previous < 1) {
      snapTimer = setTimeout(() => tweenTo(downward ? extent : 0),125)
    }
  }, {signal, passive:true})
  function interrupt() {
    if (tween) cancelAnimationFrame(tween)
    tween = 0
    destination = null
    clearTimeout(snapTimer)
  }
  window.addEventListener('wheel',e => {
    if (!e.ctrlKey && Math.abs(e.deltaY) > Math.abs(e.deltaX)) interrupt()
  },{signal,passive:true})
  window.addEventListener('keydown',e => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input,select,button')) return
    // 明确的首尾定位不与滚动停顿后的吸附竞争。
    if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault()
      tweenTo(e.key === 'Home' ? 0 : document.documentElement.scrollHeight - innerHeight)
      return
    }
    if (['PageDown','PageUp','ArrowDown','ArrowUp',' '].includes(e.key)) interrupt()
  },{signal})
  function resize() {
    const wasOpen = previous === 1
    const offset = scrollY - (extent || 0)
    const pending = destination
    interrupt()
    previous = undefined
    measure()
    if (wasOpen) window.scrollTo(0,extent+Math.max(0,offset))
    draw()
    if (pending) tweenTo(pending.expand ? extent : 0,pending.done)
    else if (previous > 0 && previous < 1) tweenTo(previous > .5 ? extent : 0)
  }
  window.addEventListener('resize',resize,{signal})
  reducedMotion.addEventListener('change',resize,{signal})
  function illuminate(x,y) {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(() => {
      hero.style.setProperty('--px',x)
      hero.style.setProperty('--py',y)
    })
  }
  hero.addEventListener('pointermove',event => {
    if (previous || reducedMotion.matches) return
    illuminate(event.clientX/innerWidth*2-1,event.clientY/innerHeight*2-1)
  },{signal})
  hero.addEventListener('pointerleave',() => illuminate(0,0),{signal})
  if (guest) {
    hero.querySelector('.show-notice').addEventListener('click', () => {
      tweenTo(extent, () => {
        const notice = catalog.querySelector('#public-notice')
        notice?.focus({ preventScroll: true })
        notice?.scrollIntoView({ block: 'nearest' })
      })
    }, { signal })
  }
  resize()
  return {
    get index(){return deck.index},
    get expanded(){return previous === 1},
    get distance(){return extent},
    restore(y) {
      window.scrollTo(0,y)
      draw()
    },
    expand: done => tweenTo(extent,done),
    collapse: () => tweenTo(0),
    destroy(){
      controller.abort()
      interrupt()
      cancelAnimationFrame(frame)
      deck.destroy()
      story.remove()
      catalog.inert = false
      catalog.style.opacity = ''
      catalog.style.transform = ''
      targets.forEach(el => { if (el) el.style.opacity = '' })
    }
  }
}
