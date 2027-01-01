import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, unlinkSync, rmdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openPractice } from '../server/practice.js'
import { makeServer } from '../server/index.js'
import { cases } from '../server/cases.js'

test('逐问计分，错答可重试，跳步和重交不改成绩', t => {
  const p = openPractice(':memory:')
  t.after(p.close)
  const submit = (q, a) => p.submit('a', 'library', q, a)
  assert.equal(submit('asset', 'LIB-065'), 'locked')
  assert.equal(submit('date', '  '), 'invalid')
  assert.equal(submit('date', '错误'), 'wrong')
  assert.equal(submit('date', ' 2026-09-05 '), 'correct')
  assert.equal(submit('date', '2026-09-05'), 'done')
  const partial = p.overview('a')
  assert.deepEqual([partial.score, partial.correct, partial.completed, partial.attempts], [10,1,0,2])
  assert.equal(partial.cases[0].questions[1].state, 'current')
  assert.equal(submit('asset', 'LIB-065'), 'correct')
  const result = p.overview('a')
  assert.deepEqual([result.score, result.correct, result.completed, result.accuracy], [30,2,1,67])
  assert.equal(p.overview('b').score, 0)
})

test('关闭后重开同一数据库可续学，收藏按身份保存', t => {
  const dir = mkdtempSync(join(tmpdir(), 'seclabx-test-'))
  const file = join(dir, 'test.sqlite')
  const a = openPractice(file)
  a.submit('a', 'library', 'date', '2026-09-05')
  a.favorite('a', 'library', true)
  a.close()
  const b = openPractice(file)
  t.after(() => { b.close(); unlinkSync(file); rmdirSync(dir) })
  assert.equal(b.overview('a').cases[0].favorite, true)
  assert.equal(b.overview('a').score, 10)
  assert.equal(b.overview('b').cases[0].favorite, false)
  b.favorite('a', 'library', false)
  assert.equal(b.overview('a').cases[0].favorite, false)
})

test('全部样例可完成，案例与小问数量分别统计', t => {
  const p = openPractice(':memory:')
  t.after(p.close)
  let total = 0
  for (const item of cases) for (const q of item.questions) {
    assert.equal(p.submit('a',item.id,q.id,q.key), 'correct')
    total += q.points
  }
  const result = p.overview('a')
  assert.deepEqual([result.score, result.completed, result.correct], [total,6,9])
})

test('本机接口不返回答案字段，不采用浏览器给定分数', async t => {
  const p = openPractice(':memory:')
  const server = makeServer(p)
  t.after(() => { server.close(); p.close() })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const url = 'http://127.0.0.1:' + server.address().port
  const get = await fetch(url + '/api/practice')
  assert.equal(get.status, 200)
  assert.doesNotMatch(await get.text(), /"key":/)
  const result = await fetch(url + '/api/attempts', {
    method:'POST', headers:{'Content-Type':'application/json'},
    body:JSON.stringify({caseId:'shift',questionId:'minutes',answer:'25',points:1000})
  })
  assert.equal((await result.json()).score, 10)
})
