// 设计稿使用合成材料和本地反馈。正式题目的判分规则只应保留在服务端。
const exercises = {
  a: {
    story: '光影展的放映室每隔 15 分钟播放一次短片。导出当天的场次记录时，第三场的开始时间丢失了。当天没有停映或加场。',
    rows: [
      ['场次', '影片', '开始时间'],
      ['01', '初光', '10:00'], ['02', '折射', '10:15'],
      ['03', '浮影', '缺失'], ['04', '暮色', '10:45']
    ],
    tasks: [{ question: '补全第三场的开始时间，使用 24 小时制。', format: 'HH:MM', expected: '10:30' }]
  },
  b: {
    story: '观测站导出了三段星轨记录。每行依次列出观测编号、观测时长（分钟）和清晰度评分。三段观测互不重叠。',
    csv: 'id,minutes,clarity\r\nOR-06,12,85\r\nOR-07,16,98\r\nOR-08,14,92\r\n',
    tasks: [
      { title: '观测编号', question: '找出清晰度评分最高的观测，填写完整编号。', format: 'OR-XX', expected: 'OR-07' },
      { title: '累计时长', question: '三段观测共持续了多少分钟？只填整数。', format: '分钟数', expected: '42' }
    ]
  },
  c: {
    story: '纸飞机航线页把起点和终点分别写在两个属性中。请根据这段页面标记确认本次航程。',
    sample: '<div data-from="SZX" data-to="HGH">纸飞机 03</div>',
    tasks: [{ question: '填写目的地的三字代码。', format: '三个英文字母', expected: 'HGH' }]
  },
  d: {
    story: '花坛设计图使用不同颜色标记花种。每个格子里只种一株花，蓝色代表鸢尾。',
    rows: [['花坛', '西', '中', '东'], ['北排', '蓝', '白', '蓝'], ['中排', '白', '蓝', '白'], ['南排', '蓝', '蓝', '白']],
    tasks: [{ question: '统计蓝色格子的数量。', format: '整数', expected: '5' }]
  },
  e: {
    story: '档案室正在整理一批环境录音。这是回声样本的音频元数据，采样率以赫兹为单位。',
    sample: 'channels = 2\nsample_rate = 48000\nbits_per_sample = 24',
    tasks: [{ question: '把采样率换算成千赫兹，只填数值。', format: '整数', expected: '48' }]
  },
  f: {
    story: '灯塔每秒记录一次灯光亮度。下面的数组按采样顺序保存了连续七秒的读数。',
    sample: 'brightness = [32, 64, 18, 81, 92, 56, 43]',
    tasks: [{ question: '找出亮度的最大值。', format: '整数', expected: '92' }]
  },
  g: {
    story: '蓝图中的三个不透明图层在同一堆叠上下文中完全重合，所有图层均使用绝对定位。',
    sample: '.roof  { z-index: 4; }\n.walls { z-index: 7; }\n.floor { z-index: 1; }',
    tasks: [{ question: '写出最上层的类名，省略开头的点。', format: '英文类名', expected: 'walls' }]
  },
  h: {
    story: '气象站以相同间隔采集了四次温度，所有读数均有效。',
    rows: [['时刻', '08:00', '10:00', '12:00', '14:00'], ['℃', '16', '18', '24', '22']],
    tasks: [{ question: '计算四次读数的算术平均值，只填数值。', format: '整数', expected: '20' }]
  },
  i: {
    story: '同一天录下的三盘磁带在搬运中打乱了顺序。每盘磁带上都标有开始录制的时间。',
    rows: [['磁带', '录制时间'], ['A', '14:05'], ['B', '09:15'], ['C', '11:40']],
    tasks: [{ question: '按从早到晚排列磁带编号，中间不加分隔符。', format: '三个英文字母', expected: 'BCA' }]
  },
  j: {
    story: '一张纸的厚度为 0.1 毫米。每对折一次，厚度变为原来的两倍。忽略空气间隙和形变。',
    sample: 'thickness = 0.1\nfor _ in range(5):\n    thickness *= 2',
    tasks: [{ question: '对折五次后厚度是多少毫米？保留一位小数。', format: '一位小数', expected: '3.2' }]
  },
  k: {
    story: '林间的三台传感器先后上传了九次温度读数。采集器按收到的顺序记下了设备代号。',
    sample: 'PINE  FIR  FIR  OAK  PINE  FIR  OAK  FIR  PINE',
    tasks: [{ question: '写出上传次数最多的设备代号。', format: '英文代号', expected: 'FIR' }]
  },
  l: {
    story: '月球车从原点出发，向东行驶 4 格，再向北行驶 3 格，最后向西行驶 1 格。向东为 x 轴正向，向北为 y 轴正向。',
    tasks: [{ question: '填写终点的 x 和 y 坐标，用英文逗号分隔。', format: 'x,y', expected: '3,3' }]
  }
}

const detailProgress = new Map()

function resetDetail() {
  detailProgress.clear()
}

function evidence({ rows, sample, csv }, removed) {
  if (rows) {
    const [headers, ...body] = rows
    return `<table><thead><tr>${headers.map(name => `<th scope="col">${name}</th>`).join('')}</tr></thead>
      <tbody>${body.map(row => `<tr>${row.map(cell => `<td>${cell}</td>`).join('')}</tr>`).join('')}</tbody></table>`
  }
  if (sample) return `<pre><code>${escapeHTML(sample)}</code></pre>`
  if (!csv) return ''
  const link = removed ? '暂停下载' : `<a class="secondary" download="star-trails.csv"
     href="data:text/csv;charset=utf-8,${encodeURIComponent(csv)}">${icon('download')} 下载</a>`
  return `<h2>材料</h2><div class="attachment">${icon('file', 24)}<span>star-trails.csv</span>${link}</div>`
}

function renderDetail(item, scene) {
  const exercise = exercises[item.id]
  const { tasks } = exercise
  const date = '2026-12-' + String(20 - Object.keys(exercises).indexOf(item.id)).padStart(2, '0')
  const removed = scene === 'removed'
  const updated = scene === 'updated'
  const progress = detailProgress.get(item.id) ?? { current: 0, drafts: [], done: new Set(), revised: false }
  detailProgress.set(item.id, progress)

  root.innerHTML = `<div class="detail">
    <nav aria-label="面包屑">${backLink()} ${icon('chevron-right', 15)} <span aria-current="page">${item.title}</span></nav>
    <header>
      <div>
        <div class="detail-title"><h1 tabindex="-1">${item.title}</h1>${favoriteButton(item)}</div>
        <div class="detail-meta">
          <span>${item.category}</span><span>${item.difficulty}</span>
          <span>${icon('calendar', 16)} ${date} 发布</span>
          <span>${icon('trophy', 16)} ${item.points} 分</span>
          <span id="detail-count"></span>
        </div>
      </div>
      ${cover(item)}
    </header>
    <div class="detail-columns">
      <article><h2>题面</h2><p>${exercise.story}</p>${evidence(exercise, removed)}</article>
      <div>
        <section id="detail-task" aria-label="作答"></section>
        <section class="detail-activity">
          <h2>题目动态</h2>
          ${removed ? '<p>题目已下架</p>' : ''}
          ${updated || progress.revised ? '<p>判分规则已修订</p>' : ''}
          <p><time>${date}</time> 首次发布</p>
        </section>
      </div>
    </div>
  </div>`

  const taskBox = root.querySelector('#detail-task')
  function drawTask() {
    const { current, drafts, done } = progress
    const task = tasks[current]
    const passed = item.solved || done.has(current)
    const blocked = removed || updated || passed
    const steps = tasks.length > 1 ? `
      <div class="detail-steps" role="group" aria-label="选择步骤">
        ${tasks.map((step, index) => `<button data-step="${index}" aria-pressed="${current === index}">
          ${index + 1} ${step.title} ${item.solved || done.has(index) ? icon('check', 15) + '<span>已完成</span>' : ''}
        </button>`).join('')}
      </div>` : ''
    root.querySelector('#detail-count').innerHTML = `${icon('users', 16)} ${item.count} 人解出`
    taskBox.innerHTML = `
      <h2>作答要求</h2>
      ${steps ? '<small>两步均为必需，全部完成后获得整题分数。</small>' : ''}
      ${steps}<p>${task.question}</p>
      ${removed ? '<p class="detail-notice">题目已下架，暂停提交和下载。</p>' : ''}
      ${updated ? `<p class="detail-notice">判分规则已更新。刷新后保留输入。${steps && !item.solved ? '所有步骤需重新作答。' : ''}</p>
        <button type="button" id="reload-task" class="secondary">${icon('refresh', 16)} 刷新题目</button>` : ''}
      ${passed ? `<p class="detail-success" role="status" tabindex="-1">${icon('check')}
        ${item.solved ? '已解出 · ' + item.points + ' 分' : '此步骤已完成'}</p>` : `
        <form id="answer-form" autocomplete="off">
          <label for="answer">答案</label>
          <input id="answer" aria-describedby="detail-message" placeholder="${task.format}" maxlength="80"
            required spellcheck="false" ${blocked ? 'readonly' : ''}>
          <button type="submit" class="primary" ${blocked ? 'disabled' : ''}>${icon('send')} 提交答案</button>
          <div role="status" id="detail-message"></div>
        </form>`}
    `
    const stepButtons = taskBox.querySelectorAll('[data-step]')
    for (const button of stepButtons) {
      button.onclick = () => {
        progress.current = Number(button.dataset.step)
        drawTask()
        taskBox.querySelector('[aria-pressed=true]').focus()
      }
    }
    if (updated) {
      taskBox.querySelector('#reload-task').onclick = () => {
        done.clear()
        progress.revised = true
        setScene('normal')
        root.querySelector('#answer, .detail-success').focus()
      }
    }
    if (passed) return
    const form = taskBox.querySelector('form')
    const input = form.querySelector('input')
    const submit = form.querySelector('button')
    const message = form.querySelector('#detail-message')
    input.value = drafts[current] ?? ''
    input.oninput = () => {
      drafts[current] = input.value
      input.removeAttribute('aria-invalid')
      message.textContent = ''
    }
    form.onsubmit = event => {
      event.preventDefault()
      if (blocked || submit.disabled) return
      const answer = input.value.trim().normalize('NFKC').toLowerCase()
      if (scene === 'offline') {
        message.innerHTML = '连接中断，答案尚未提交。<button type="button">重试</button>'
        message.querySelector('button').onclick = () => {
          setScene('normal')
          root.querySelector('#answer-form').requestSubmit()
        }
        return
      }
      submit.disabled = true
      for (const button of stepButtons) button.disabled = true
      input.readOnly = true
      submit.textContent = '正在提交…'
      message.textContent = ''
      setTimeout(() => {
        if (!form.isConnected) return
        if (answer !== task.expected.toLowerCase()) {
          submit.disabled = false
          for (const button of stepButtons) button.disabled = false
          input.readOnly = false
          submit.innerHTML = `${icon('send')} 提交答案`
          input.setAttribute('aria-invalid', 'true')
          message.textContent = '答案不正确，请检查后重试。'
          input.focus()
          return
        }
        done.add(current)
        drafts[current] = ''
        if (done.size === tasks.length) {
          markSolved(item)
          done.clear()
        }
        drawTask()
        taskBox.querySelector('.detail-success').focus()
      }, 320)
    }
  }
  drawTask()
}
