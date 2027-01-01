import { DatabaseSync } from 'node:sqlite'
import { cases } from './cases.js'

export function openPractice(filename) {
  const db = new DatabaseSync(filename)
  db.exec(`
    CREATE TABLE IF NOT EXISTS attempts (
      id INTEGER PRIMARY KEY, learner TEXT NOT NULL, case_id TEXT NOT NULL,
      question_id TEXT NOT NULL, correct INTEGER NOT NULL, points INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE UNIQUE INDEX IF NOT EXISTS first_solve
      ON attempts(learner,case_id,question_id) WHERE correct = 1;
    CREATE TABLE IF NOT EXISTS favorites (
      learner TEXT NOT NULL, case_id TEXT NOT NULL, PRIMARY KEY(learner,case_id)
    );
  `)
  const history = db.prepare('SELECT * FROM attempts WHERE learner=? ORDER BY id DESC')
  const bookmarks = db.prepare('SELECT case_id FROM favorites WHERE learner=?')
  const add = db.prepare('INSERT INTO attempts(learner,case_id,question_id,correct,points) VALUES(?,?,?,?,?)')
  const save = db.prepare('INSERT OR IGNORE INTO favorites VALUES(?,?)')
  const remove = db.prepare('DELETE FROM favorites WHERE learner=? AND case_id=?')

  function overview(learner) {
    const events = history.all(learner)
    const stars = new Set(bookmarks.all(learner).map(row => row.case_id))
    const list = cases.map(({ questions, ...item }) => {
      const attempts = events.filter(row => row.case_id === item.id)
      const solves = attempts.filter(row => row.correct)
      const solved = new Set(solves.map(row => row.question_id))
      const next = questions.find(q => !solved.has(q.id))
      return {
        ...item, favorite: stars.has(item.id), solved: solved.size, complete: !next,
        attempts: attempts.length, score: solves.reduce((sum, row) => sum + row.points, 0),
        total: questions.reduce((sum, q) => sum + q.points, 0),
        questions: questions.map(({ id, points, prompt, format }) => ({
          id, points, prompt, format, state: solved.has(id) ? 'done' : next?.id === id ? 'current' : 'locked'
        }))
      }
    })
    const correct = events.filter(row => row.correct).length
    return {
      cases: list, completed: list.filter(item => item.complete).length,
      score: list.reduce((sum, item) => sum + item.score, 0),
      accuracy: events.length ? Math.round(correct * 100 / events.length) : null,
      attempts: events.length, correct,
      recent: events.slice(0, 20).map(({ case_id, question_id, correct, points, created_at }) =>
        ({ caseId: case_id, questionId: question_id, correct: !!correct, points, time: created_at.replace(' ', 'T') + 'Z' }))
    }
  }

  function submit(learner, caseId, questionId, answer) {
    const item = cases.find(entry => entry.id === caseId)
    const question = item?.questions.find(q => q.id === questionId)
    if (!question || typeof answer !== 'string' || !answer.trim() || answer.length > 200) return 'invalid'
    db.exec('BEGIN IMMEDIATE')
    try {
      const record = overview(learner).cases.find(entry => entry.id === caseId)
      const { state } = record.questions.find(q => q.id === questionId)
      let status = state
      if (state === 'current') {
        const correct = answer.trim() === question.key
        add.run(learner, caseId, questionId, Number(correct), correct ? question.points : 0)
        status = correct ? 'correct' : 'wrong'
      }
      db.exec('COMMIT')
      return status
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }

  function favorite(learner, caseId, value) {
    if (!cases.some(entry => entry.id === caseId) || typeof value !== 'boolean') return 'invalid'
    ;(value ? save : remove).run(learner, caseId)
    return 'saved'
  }

  return { overview, submit, favorite, close: () => db.close() }
}
