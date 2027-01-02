// 仅在示例身份获准后加载。与公开摘要分开，避免用学员状态污染访客卡片。
function practiceItems() {
  const remaining = [
    ['d', '像素花园', 'Misc', '简单', 100, 318, '图形推理', '观察像素花圃，统计指定颜色的方块。'],
    ['e', '回声档案', '取证分析', '中等', 200, 129, '数据处理', '读取录音元数据，换算采样率。'],
    ['f', '雾中灯塔', '编程', '简单', 100, 201, '时间序列', '从灯塔的亮度记录中找出峰值。'],
    ['g', '蓝图碎片', 'Web', '中等', 200, 95, '页面结构', '根据页面图层的叠放顺序找出顶层。'],
    ['h', '云端气象站', '数据分析', '简单', 100, 176, '数据处理', '汇总气象站记录，计算平均气温。'],
    ['i', '失序的磁带', '取证分析', '中等', 200, 104, '时间序列', '按录制时间重排散落的磁带。'],
    ['j', '折叠空间', '编程', '中等', 200, 88, '图形推理', '推算连续对折后纸张的厚度。'],
    ['k', '信号之森', '数据分析', '简单', 100, 159, '数据处理', '在采样记录里找出最常见的信号。'],
    ['l', '月面漫游', 'Misc', '中等', 200, 79, '图形推理', '跟随月球车的足迹，确定最终坐标。']
  ].map(([id, title, category, difficulty, points, count, topic, summary]) =>
    ({ id, title, category, difficulty, points, baseCount: count, topic, summary }))
  return [...publicItems.map(item => ({...item})), ...remaining]
}

const seededSolves = ['e','g']
function emptyRecord(id) {
  const solved = id === 'lin' ? [...seededSolves] : []
  return { favorites:[], solved, awards:Object.fromEntries(solved.map(k => [k,200])), wrong:0, reset:0 }
}
function readRecord(id) {
  const saved = readExample(practiceKey(id))
  const fallback = emptyRecord(id)
  const ids = (value, defaults) => Array.isArray(value)
    ? [...new Set(value.filter(k => itemById.has(k)))] : defaults
  const solved = ids(saved?.solved, fallback.solved)
  const awards = Object.fromEntries(solved.map(k => {
    const award = saved?.awards?.[k]
    return [k, Number.isFinite(award) ? award : itemById.get(k).points]
  }))
  return {
    favorites: ids(saved?.favorites, []), solved, awards,
    wrong: Number.isSafeInteger(saved?.wrong) && saved.wrong > 0 ? saved.wrong : 0,
    reset: Number.isSafeInteger(saved?.reset) ? saved.reset : 0
  }
}
function save() {
  if (canPractice()) writeExample(practiceKey(membership.active),state)
}
function studyRecords() {
  return accounts.map(({id}) => ({id, data:id === membership.active ? state : readRecord(id)}))
}
function syncData() {
  const totals = new Map()
  for (const {data} of studyRecords()) {
    for (const id of data.solved) totals.set(id,(totals.get(id) || 0) + 1)
  }
  const solved = new Set(state.solved)
  const favorites = new Set(state.favorites)
  for (const item of items) {
    item.solved = solved.has(item.id)
    item.count = item.baseCount - Number(seededSolves.includes(item.id)) + (totals.get(item.id) || 0)
    item.favorite = favorites.has(item.id)
  }
}
function markSolved(item) {
  if (item.solved || !canPractice()) return
  state.solved.push(item.id)
  state.awards[item.id] = item.points
  save()
  syncData()
}
