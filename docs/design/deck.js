// 相位每前进 1，右侧牌就来到正面。反向时沿原轨迹返回。
function createDeck({ stage, cards, initial, onChange, reduced }) {
  const count = cards.length
  if (count < 2) {
    if (count) cards[0].dataset.slot = '0'
    return { index: 0, destroy() {} }
  }
  const events = new AbortController()
  const { signal } = events
  const wrap = n => (n % count + count) % count
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n))
  const labels = cards.map(card => card.querySelector('.info'))
  const slots = [
    { x: 0, y: 0, angle: -6, scale: 1, arc: [-26, -6, -9, -.055] },
    { x: 23, y: -2, angle: 10, scale: .96, arc: [23, -3, 8, -.042] },
    { x: -21, y: 4, angle: -19, scale: .89, arc: [0, 8, 0, -.055] }
  ]
  let phase = cards[initial] ? initial : 0, target = phase, velocity = 0, front
  let frame, lastTime, drag, blockClick = false

  function paint() {
    const base = Math.floor(phase)
    const progress = phase - base
    const lift = Math.sin(Math.PI * progress)
    const next = wrap(Math.round(phase))
    if (next !== front) {
      if (cards[front]?.contains(document.activeElement)) stage.focus({ preventScroll: true })
      front = next
      cards.forEach((card, i) => {
        card.dataset.slot = wrap(i - front)
        card.inert = i !== front
      })
      onChange(front)
    }
    cards.forEach((card, i) => {
      const slot = wrap(i - base)
      const start = slots[slot], end = slots[wrap(slot - 1)]
      const interpolate = (key, arc) => start[key] + (end[key] - start[key]) * progress + arc * lift
      // 两张交接的牌在中途向两侧分开，第三张从后方穿过。
      const x = interpolate('x', start.arc[0])
      const y = interpolate('y', start.arc[1])
      const angle = interpolate('angle', start.arc[2])
      const scale = interpolate('scale', start.arc[3])
      card.style.transform = `translate(${x}%, ${y}%) rotate(${angle}deg) scale(${scale})`
      card.style.zIndex = i === front ? '5' : slot === 2 ? '1' : '3'
      const visibility = slot === 0 ? 1 - progress : slot === 1 ? progress : 0
      labels[i].style.opacity = clamp((visibility - .24) / .58, 0, 1)
    })
  }

  function snap() {
    cancelAnimationFrame(frame)
    frame = 0
    phase = target
    velocity = 0
    paint()
  }
  function step(now) {
    // 欠阻尼弹簧的解析解，位置和速度都从上一帧延续，刷新率不影响轨迹。
    const dt = Math.max(0, now - lastTime) / 1000
    lastTime = now
    const decay = 13, frequency = 8
    const falloff = Math.exp(-decay * dt)
    const c = Math.cos(frequency * dt)
    const s = Math.sin(frequency * dt) / frequency
    const delta = phase - target
    phase = target + falloff * (delta * c + (velocity + decay * delta) * s)
    velocity = falloff * (velocity * c - (decay * velocity + (decay ** 2 + frequency ** 2) * delta) * s)
    if (Math.abs(phase - target) < .0015 && Math.abs(velocity) < .03) return snap()
    paint()
    frame = requestAnimationFrame(step)
  }
  function settle(to) {
    target = to
    if (reduced.matches) return snap()
    if (!frame) {
      lastTime = performance.now()
      frame = requestAnimationFrame(step)
    }
  }
  function turn(direction) {
    if (drag || !direction || signal.aborted) return
    // 在途操作只更新目标，防止连按时积压多次翻页。
    const sign = Math.sign(direction)
    const goal = target + sign
    settle(Math.abs(goal - phase) > 1.45 ? target : goal)
  }
  function go(index) {
    if (drag || signal.aborted) return
    const near = Math.round(phase)
    const offset = wrap(index - near)
    settle(near + (offset > count / 2 ? offset - count : offset))
  }

  stage.addEventListener('dragstart', event => event.preventDefault(), { signal })
  stage.addEventListener('pointerdown', event => {
    blockClick = false
    if (drag || event.button !== 0 || event.target.closest('.favorite') ||
        !cards[front].contains(event.target)) return
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp,
      width: cards[front].offsetWidth * .78, active: false }
  }, { signal })
  window.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId) return
    const dx = drag.x - event.clientX
    if (!drag.active) {
      if (Math.abs(dx) < 6) return
      if (Math.abs(event.clientY - drag.y) > Math.abs(dx)) {
        drag = null
        return
      }
      cancelAnimationFrame(frame)
      frame = 0
      drag.active = true
      drag.start = phase
      drag.anchor = Math.round(phase)
      velocity = 0
      blockClick = true
      stage.setPointerCapture(event.pointerId)
    }
    const dt = Math.max(5, event.timeStamp - drag.time)
    const next = clamp(drag.start + dx / drag.width, drag.anchor - 1, drag.anchor + 1)
    const rate = clamp((next - phase) * 1000 / dt, -4, 4)
    velocity += (rate - velocity) * (1 - Math.exp(-dt / 24))
    phase = next
    drag.time = event.timeStamp
    if (!reduced.matches) paint()
  }, { signal })
  function release(event) {
    if (!drag || (event.pointerId != null && event.pointerId !== drag.id)) return
    const held = drag
    drag = null
    if (!held.active) return
    if (stage.hasPointerCapture(held.id)) stage.releasePointerCapture(held.id)
    if (event.timeStamp - held.time > 80 || event.type !== 'pointerup') velocity = 0
    const distance = phase - held.anchor + velocity * .13
    const change = event.type === 'pointerup' && Math.abs(distance) >= .34
    settle(held.anchor + (change ? Math.sign(distance) : 0))
  }
  for (const name of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(name, release, { signal })
  stage.addEventListener('lostpointercapture', release, { signal })
  stage.addEventListener('click', event => {
    if (!blockClick || !event.detail) return
    blockClick = false
    event.preventDefault()
    event.stopImmediatePropagation()
  }, { capture: true, signal })
  stage.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    turn(event.key === 'ArrowLeft' ? -1 : 1)
  }, { signal })
  let wheelTime = -Infinity, wheelSum = 0, wheelDirection = 0
  stage.addEventListener('wheel', event => {
    if (drag || event.ctrlKey || Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return
    event.preventDefault()
    if (event.timeStamp - wheelTime > 170) wheelDirection = wheelSum = 0
    wheelTime = event.timeStamp
    if (wheelDirection === Math.sign(event.deltaX)) return
    const unit = event.deltaMode === 2 ? stage.clientWidth : event.deltaMode === 1 ? 20 : 1
    wheelSum += event.deltaX * unit
    if (Math.abs(wheelSum) >= 50) {
      wheelDirection = Math.sign(wheelSum)
      wheelSum = 0
      turn(wheelDirection)
    }
  }, { signal, passive: false })
  reduced.addEventListener('change', snap, { signal })
  paint()
  return {
    turn, go, get index() { return front },
    destroy() {
      events.abort()
      cancelAnimationFrame(frame)
      if (drag && stage.hasPointerCapture(drag.id)) stage.releasePointerCapture(drag.id)
      drag = null
    }
  }
}
