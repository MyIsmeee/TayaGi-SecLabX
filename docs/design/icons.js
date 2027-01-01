const paths = {
  'arrow-up-right': 'M5 19 19 5M6 5h13v13',
  'arrow-right': 'M4 12h16m-7-7 7 7-7 7',
  'arrow-left': 'M20 12H4m7-7-7 7 7 7',
  'chevron-right': 'm9 6 6 6-6 6',
  'chevron-left': 'm15 6-6 6 6 6',
  'chevron-down': 'm6 9 6 6 6-6',
  bookmark: 'M6 21V5q0-2 2-2h8q2 0 2 2v16l-6-4z',
  check: 'm4 12 5 5 11-11',
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  clock: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 6v6l4 2',
  users: 'M2 20v-1q0-5 6-5t6 5v1M12 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0M16 4q6 3 0 7m1 3q5 0 5 6',
  trophy: 'M6 3h12v5q0 7-6 7T6 8zM6 5H2q0 7 5 7m11-7h4q0 7-5 7m-5 3v6m-5 0h10',
  alert: 'M10 4Q12 1 14 4L22 18Q23 21 20 21H4Q1 21 2 18ZM12 9v4m0 4v.2',
  refresh: 'M20 9A8.5 8.5 0 0 0 4 8m16-5v6h-6M4 15a8.5 8.5 0 0 0 16 1M4 21v-6h6',
  send: 'M3 10 21 3l-7 18-3-8zm8 3L21 3',
  calendar: 'M4 5h16v16H4zM8 3v4m8-4v4M4 10h16',
  file: 'M5 3h9l5 5v13H5zm9 0v6h5',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  list: 'M3 5h2m4 0h12M3 12h2m4 0h12M3 19h2m4 0h12',
  layers: 'm2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0m-2 5 6 6',
  clear: 'M6 6l12 12M6 18 18 6',
  chart: 'M4 3v17h17M9 15v-4m5 4V5m5 10V8',
  web: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20',
  code: 'm7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
  misc: 'M9 3 6 9l-4 2 5 2 2 6 2-6 5-2-5-2zM18 2v6m-3-3h6m-3 9v7m-3-3.5h6',
  sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  moon: 'M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z',
  sliders: 'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0m6 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  sort: 'M3 6h11M3 12h8M3 18h5M18 4v16l-4-4m4 4 4-4',
  signal: 'M5 19v-4m7 4V9m7 10V4',
  tag: 'M3 3h9l10 10-9 9L3 12zM8 8h.2'
}

function icon(name, size = 18) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="${paths[name]}"/></svg>`
}
