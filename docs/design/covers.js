// 横幅左右预留裁切区，主体和投影共用画布中心的局部坐标。
function cover(item) {
  const ice = ['#daeaff', '#9fc9ff', '#4b9bff', '#1652cf', '#0b317e']
  const plum = ['#ede5ff', '#c4b8ff', '#9778ff', '#6743e0', '#382288']
  const mint = ['#d7f8f6', '#97e9e3', '#3fc8ca', '#008b9b', '#095875']
  const iris = ['#e2eaff', '#b0c5ff', '#708eff', '#354fcb', '#1b337c']
  const palettes = { a: ice, b: plum, c: mint, d: iris, e: mint, f: ice, g: plum, h: ice, i: iris, j: mint, k: iris, l: plum }
  const [light, sky, mid, blue, ink] = palettes[item.id] || ice
  const repeat = (n, render) => Array.from({ length: n }, (_, i) => render(i)).join('')
  const gradient = (id, colors) => `<linearGradient id="${id}" x2="90%" y2="62%">
    ${colors.map((color, i) => `<stop offset="${i / (colors.length - 1)}" stop-color="${color}"/>`).join('')}
  </linearGradient>`
  const ball = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#orb)" stroke="#fff" stroke-width=".45"/>`
  const slab = (y, fill, opacity) => `<g transform="translate(0 ${y})" opacity="${opacity}">
    <path d="M-49 0v4L0 28l49-24V0L0 23Z" fill="url(#edge)"/>
    <path d="M-49 0 0-23 49 0 0 24Z" fill="${fill}" stroke="#fff"/>
  </g>`
  const cube = (x, y, size) => `<g transform="translate(${x} ${y}) scale(${size})" stroke="#fff" stroke-width=".04">
    <path d="M-1 0 0-.5 1 0 0 .5Z" fill="url(#glass)"/>
    <path d="M-1 0 0 .5v1.2l-1-.5Z" fill="url(#edge)"/>
    <path d="M1 0 0 .5v1.2l1-.5Z" fill="url(#deep)"/>
  </g>`
  const art = {
    a: () => `
      <g transform="rotate(-17) scale(.91 1)">
        <ellipse rx="41" ry="40" cx="6" cy="3" fill="url(#deep)" stroke="${mid}"/>
        <circle r="40" fill="url(#edge)" stroke="white"/>
        <circle r="35" fill="${ink}"/><circle cy="1" r="34" fill="url(#glass)" stroke="white"/>
        ${repeat(12, i => `<path d="M0-30v4" stroke="${blue}" stroke-width="2" transform="rotate(${i * 30})"/>`)}
        <path d="M-11-15 0 0 22-8" fill="none" stroke="${ink}" stroke-linecap="round" stroke-width="4"/>
        <path d="M0 0 6 24" stroke="${mid}" stroke-width="2"/>
        ${ball(0, 0, 4)}
        <path d="M-36-3A36 36 0 0 1 5-36" fill="none" stroke="white" stroke-width="2"/>
      </g>
      <path d="M-82 10h26m-16 6h24M54-12h20m-15 6h31" stroke="white" stroke-width="2"/>
      ${ball(-56, -18, 6)}${ball(65, 18, 4)}`,
    b: () => `
      <g transform="rotate(-18)">
        <ellipse rx="74" ry="16" fill="none" stroke="${blue}" stroke-width="5"/>
        <circle r="36" fill="url(#orb)"/>
        <path d="M-34-10Q-15-3 32-17M-35-4Q-8 2 35-9M-30 19Q-7 25 30 19"
          fill="none" stroke="#fff" opacity=".27" stroke-width="3"/>
        <path d="M-74 0a74 16 0 0 0 148 0" fill="none" stroke="url(#glass)" stroke-width="6"/>
        <ellipse rx="87" ry="21" fill="none" stroke="#fff" stroke-dasharray="27 3 1 3"/>
        ${ball(-59, -16, 7)}${ball(44, 18, 4)}
      </g>${ball(68, 21, 7)}`,
    c: () => `
      <path d="M-182 24Q-85 0-98 24T-46 13" stroke="${blue}" stroke-dasharray="5 4" fill="none"/>
      <g stroke-linejoin="round" stroke="white" stroke-width=".7">
        <path d="M-69-2 66-35-26 12Z" fill="url(#glass)"/>
        <path d="M-26 12 66-35-15 36Z" fill="url(#deep)"/>
        <path d="M-15 36-9 15 13 19Z" fill="${ink}"/>
        <path d="M-10 13 66-35 32 36Z" fill="url(#edge)"/>
        <path d="M-10 13 66-35 28 29Z" fill="url(#glass)"/>
      </g>${ball(-68, -23, 4)}${ball(73, 14, 7)}`,
    d: () => `
      ${slab(15, 'url(#glass)', .95)}
      ${cube(-22,-11,20)}${cube(20,-20,21)}${cube(0,-4,19)}${cube(-1,-36,18)}
      ${cube(-60,4,8)}${cube(57,-15,10)}${cube(-41,-31,6)}`,
    e: () => `
      <g fill="none" stroke="#fff">
        <ellipse rx="83" ry="25" transform="rotate(-7)"/>
        <ellipse rx="102" ry="33" transform="rotate(-7)" stroke-dasharray="4 5"/>
      </g>
      ${[8,19,32,18,43,66,38,82,55,31,62,41,18,25,9].map((h, i) =>
        `<g transform="translate(${(i - 7) * 10} ${-h / 2})">
          <rect width="8" height="${h}" rx="4" fill="url(#deep)"/>
          <rect x="-2" y="-1" width="7" height="${h}" rx="3.5" fill="url(#edge)" stroke="white" stroke-width=".5"/>
        </g>`).join('')}
      ${ball(-79,-24,6)}${ball(80,25,4)}`,
    f: () => `
      <path d="M0-27 155-45v44Z M0-27-167-42v46Z" fill="#fff" opacity=".63"/>
      <ellipse cy="33" rx="63" ry="8" fill="none" stroke="white"/>
      <path d="M-43 39-30 24 6 16 36 23 48 39Z" fill="url(#edge)"/>
      <path d="M-9-17H9L19 32q-19 7-38 0Z" fill="url(#glass)" stroke="white"/>
      <path d="M-11-8Q0-3 11-8L13 3Q0 9-13 3ZM-15 14Q0 20 15 14L17 24Q0 30-17 24Z" fill="url(#deep)"/>
      <rect x="-9" y="-32" width="18" height="14" fill="white" stroke="${blue}" stroke-width="2"/>
      <path d="M0-45v7M-4-31v13M4-31v13" stroke="${blue}" stroke-width="2"/>
      <path d="M-15-32 0-42 15-32ZM-14-18h28v5h-28Z" fill="url(#deep)"/>
      <path d="M-154 14h111m-82 8h89M50 8h142M69 17h52" stroke="#fff" stroke-width="3" opacity=".8"/>`,
    g: () => `
      ${slab(15, 'url(#deep)', .92)}${slab(0, 'url(#edge)', .9)}${slab(-16, 'url(#glass)', .9)}
      <path d="M-31-16 0-31 30-16 0-1ZM-12-25 3-18-13-9M11-6-4-13 14-22" fill="none" stroke="${blue}"/>
      ${cube(-65, -15, 7)}${cube(62, 9, 8)}`,
    h: () => `
      <path d="M-29 24a20 20 0 0 1 0-40 30 30 0 0 1 58 5 18 18 0 0 1 0 36Z" fill="url(#deep)" transform="translate(6 2)"/>
      <path d="M-29 24a20 20 0 0 1 0-40 30 30 0 0 1 58 5 18 18 0 0 1 0 36Z" fill="url(#glass)" stroke="white" stroke-width="1.4"/>
      <path d="M-26-11A25 25 0 0 1 22-14" stroke="white" stroke-width="3" fill="none"/>
      ${repeat(5, i => `<path d="M${i * 14 - 24} 31l-5 ${i % 2 ? 11 : 6}" stroke="${blue}" stroke-width="3" stroke-linecap="round"/>`)}
      ${ball(-69, -2, 7)}${ball(58, -23, 9)}`,
    i: () => `
      <g transform="rotate(-13)">
        <rect x="-45" y="-27" width="98" height="62" rx="6" fill="url(#deep)"/>
        <rect x="-50" y="-31" width="98" height="62" rx="6" fill="url(#edge)" stroke="white"/>
        <rect x="-43" y="-25" width="84" height="41" rx="4" fill="url(#glass)"/>
        <path d="M-42-18H40" stroke="${blue}" stroke-width="4"/>
        <rect x="-33" y="-11" width="64" height="22" rx="11" fill="${ink}"/>
        <path d="M-32 31l5-12h52l5 12Z" fill="url(#deep)"/>
        ${[-22, 20].map(x => `<circle cx="${x}" r="8" fill="${sky}" stroke="white"/>
          <circle cx="${x}" r="5" fill="${ink}" stroke="#fff" stroke-width="3" stroke-dasharray="2 3"/>`).join('')}
        <rect x="-10" y="-3" width="18" height="6" rx="2" fill="white"/>
      </g>`,
    j: () => `
      <g stroke="white" stroke-width=".65" stroke-linejoin="round">
        <path d="M-58-23-20-41 5-3 56-19 30 31-19 39Z" fill="url(#glass)"/>
        <path d="M-58-23-8-8-19 39Z M-8-8 56-19 30 31Z" fill="url(#edge)"/>
        <path d="M-19 39-8-8 30 31Z" fill="url(#deep)"/>
        <path d="M-8-8 18-39 56-19Z" fill="url(#glass)"/>
      </g>${ball(-64, 17, 5)}${ball(73, -18, 9)}`,
    k: () => `
      ${slab(17,'url(#glass)', .9)}
      <path d="M-17 24 0-18 17 24M-12 11h24M-6-3H6M-11 10l27 14M11 10l-27 14"
        fill="none" stroke="url(#deep)" stroke-width="4" stroke-linejoin="round"/>
      ${[-1, 1].map(s => `<g transform="translate(0 -17) scale(${s} 1)" fill="none" stroke="url(#edge)" stroke-width="5" stroke-linecap="round">
        <path d="M15-10q7 10 0 20M25-17q13 17 0 34M36-23q16 23 0 46"/>
      </g>`).join('')}
      ${ball(0, -17, 9)}${cube(-59, 10, 8)}${cube(60, 3, 10)}`,
    l: () => `
      ${ball(-25, -3, 35)}
      <g fill="${blue}" opacity=".28">
        <circle cx="-42" cy="-14" r="8"/><circle cx="-25" cy="-24" r="4"/>
        <circle cx="-39" cy="6" r="5"/><circle cx="-19" cy="9" r="11"/>
      </g>
      <g transform="translate(28 0) rotate(24)">
        <path d="M-50 0h100" stroke="${ink}" stroke-width="5"/>
        ${[-52,18].map(x=>`<g transform="translate(${x})">
          <rect y="-11" width="34" height="22" fill="url(#deep)" stroke="white"/>
          <path d="M0 0h34M11-11v22M22-11v22" stroke="white" opacity=".7"/>
        </g>`).join('')}
        <rect x="-12" y="-16" width="24" height="34" rx="4" fill="url(#glass)" stroke="white"/>
        <path d="M-14-23a14 11 0 0 0 28 0Z" fill="url(#edge)" stroke="white"/>
        <path d="M0-24v-7" stroke="${ink}" stroke-width="2"/>
      </g>`,
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="620" height="104" viewBox="-310 -52 620 104">
    <defs>
      ${gradient('back', [sky, light, '#f4fbff', light, sky])}
      ${gradient('glass', ['white', light, sky, 'white'])}
      ${gradient('edge', [mid, 'white', sky, mid, blue])}
      ${gradient('deep', [blue, mid, blue, ink])}
      <radialGradient id="orb" cx="28%" cy="20%" r="84%">
        <stop stop-color="white"/><stop offset=".35" stop-color="${sky}"/>
        <stop offset=".72" stop-color="${mid}"/><stop offset=".92" stop-color="${blue}"/><stop offset="1" stop-color="${sky}"/>
      </radialGradient>
      <radialGradient id="shadow"><stop stop-color="${blue}" stop-opacity=".42"/><stop offset="1" stop-color="${blue}" stop-opacity="0"/></radialGradient>
      <pattern id="grid" width="36" height="24" patternUnits="userSpaceOnUse">
        <path d="M0 12 18 0 36 12 18 24Z" stroke="${mid}" stroke-width=".55" fill="none" opacity=".33"/>
        <circle cy="12" r="1" fill="${blue}" opacity=".3"/>
      </pattern>
    </defs>
    <rect x="-310" y="-52" width="620" height="104" fill="url(#back)"/>
    <rect x="-310" y="-52" width="620" height="104" fill="url(#grid)"/>
    <path d="M-105 19v10m-5-5h10M98-21v10m-5-5h10M133 27v6m-3-3h6M-83-36v6m-3-3h6" stroke="white" stroke-width="2"/>
    <ellipse cy="39" rx="65" ry="11" fill="url(#shadow)"/>
    ${(art[item.id] || art.a)()}
  </svg>`
  return `<img alt="" width="620" height="104" src="data:image/svg+xml,${encodeURIComponent(svg)}">`
}
