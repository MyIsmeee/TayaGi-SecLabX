// 其余学员为固定的对照样例，两个可操作身份按各自的练习记录计算。
const sampleResults = [
  {id:'01', name:'许岚', points:300, solved:2, attempts:2},
  {id:'02', name:'季航', points:300, solved:3, attempts:4},
  {id:'03', name:'夏晴', points:200, solved:1, attempts:3},
  {id:'04', name:'韩松', points:100, solved:1, attempts:2},
  {id:'05', name:'安宁', points:100, solved:1, attempts:3},
  {id:'06', name:'吴桐', points:0, solved:0, attempts:1}
]

function rankSnapshot() {
  const members = studyRecords().filter(({id}) => membership[id].member).map(({id,data}) => ({
    id,
    name: accounts.find(a => a.id === id).name,
    points: Object.values(data.awards).reduce((sum,n) => sum+n,0),
    solved: data.solved.length,
    attempts: data.solved.length + data.wrong
  }))
  const rows = [...sampleResults, ...members].sort((a,b) => b.points-a.points || a.id.localeCompare(b.id))
  let place = 0
  return rows.map((row,i) => {
    if (row.points !== rows[i-1]?.points) place = i+1
    return {...row,place}
  })
}

function renderRanking() {
  root.innerHTML = `<section class="ranking wrap">
    <div class="ranking-head">
      <h1 tabindex="-1">排行榜</h1>
      <button id="refresh-ranking">${icon('refresh',16)}刷新</button>
    </div>
    <div class="rank-sheet">
      <table aria-label="学员总榜">
        <thead><tr><th scope="col">名次</th><th scope="col">学员</th><th scope="col">解题数</th>
          <th scope="col">正确率</th><th scope="col">总分</th></tr></thead>
        <tbody></tbody>
      </table>
    </div>
    <p>按总分排名，同分并列。正确率按整题尝试计算，单步作答不计入。</p>
  </section>`
  function refresh() {
    const rows = rankSnapshot()
    root.querySelector('tbody').innerHTML = rows.map(row => {
      const self = row.id === membership.active
      const hue = row.id === 'lin' ? 0 : row.id === 'zhou' ? 2 : Number(row.id)%4
      const accuracy = row.attempts ? Number((row.solved*100/row.attempts).toFixed(1))+'%' : '—'
      return `<tr data-rank-id="${row.id}" class="${self ? 'self' : ''}">
        <td><span class="place ${row.place <= 3 ? 'podium' : ''}">${row.place}</span></td>
        <th scope="row">
          <span class="rank-avatar hue-${hue}" aria-hidden="true">${row.name[0]}</span>
          ${row.name}${self ? '<span class="my-label">我</span>' : ''}
        </th>
        <td>${row.solved}</td><td>${accuracy}</td><td class="total-score">${row.points}</td>
      </tr>`
    }).join('')
  }
  refresh()
  root.querySelector('#refresh-ranking').onclick = () => {
    refresh()
    announce('榜单已刷新')
  }
  root.querySelector('h1').focus({preventScroll:true})
}
