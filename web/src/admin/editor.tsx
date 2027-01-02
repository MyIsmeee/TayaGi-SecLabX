import { useLayoutEffect, useRef, useState, type SubmitEvent } from 'react'
import type { PublishedSummary, PublishRequest } from '../api/generated'
import { AccessError } from '../api/session'
import { Button } from '../ui/button'
import { publish, PublishError } from './publishing'

type EditorProps = {
  onDismiss: () => void
  onPublished: (summary: PublishedSummary) => void
  onDenied: (error: AccessError) => void
}

export function Editor({ onDismiss, onPublished, onDenied }: EditorProps) {
  const modal = useRef<HTMLDialogElement>(null)
  const submission = useRef<AbortController | null>(null)
  const [id] = useState(() => crypto.randomUUID())
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  useLayoutEffect(() => {
    const dialog = modal.current
    dialog?.showModal()
    return () => {
      submission.current?.abort()
      dialog?.close()
    }
  }, [])

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submission.current) return
    const form = new FormData(event.currentTarget)
    const text = (key: string) => String(form.get(key) ?? '')
    const draft: PublishRequest = {
      id,
      title: text('title').trim(),
      summary: text('summary').trim(),
      category: text('category').trim(),
      topic: text('topic').trim(),
      difficulty: text('difficulty'),
      points: Number(text('points')),
      body: text('body').trim(),
      instructions: text('instructions').trim(),
      answer: text('answer'),
      ignoreCase: form.has('ignoreCase'),
    }
    if (!draft.title || !draft.summary || !draft.category || !draft.topic ||
        !draft.body || !draft.instructions || !draft.answer.trim()) {
      setError('请完整填写题目信息，内容不能全为空白。')
      return
    }
    const controller = new AbortController()
    submission.current = controller
    setPending(true)
    setError('')
    try {
      const result = await publish(draft, controller.signal)
      if (!controller.signal.aborted) onPublished(result)
    } catch (reason) {
      if (controller.signal.aborted) return
      if (reason instanceof AccessError) return onDenied(reason)
      setError(reason instanceof PublishError ? reason.message : '暂时无法确认发布结果，可保留当前内容重试。')
    } finally {
      submission.current = null
      if (!controller.signal.aborted) setPending(false)
    }
  }

  return (
    <dialog ref={modal} className="publish-editor" aria-labelledby="editor-title"
      onCancel={event => { event.preventDefault(); if (!submission.current) onDismiss() }}>
      <form method="post" autoComplete="off" onSubmit={submit}>
        <h2 id="editor-title">新建普通题</h2>
        <fieldset disabled={pending} className="grid grid-cols-4 gap-4">
          <label className="col-span-4">题目名称<input name="title" required maxLength={80} /></label>
          <label>方向<input name="category" required maxLength={32} /></label>
          <label>专题<input name="topic" required maxLength={32} /></label>
          <label>难度
            <select name="difficulty" required>
              {['简单', '中等', '困难', '极难'].map(value => <option key={value}>{value}</option>)}
            </select>
          </label>
          <label>分值<input type="number" name="points" required min={1} max={10000} defaultValue={100} /></label>
          <label className="col-span-4">简介<input name="summary" required maxLength={180} /></label>
          <label className="col-span-4">题面<textarea name="body" rows={4} required maxLength={12000} /></label>
          <label className="col-span-4">作答要求<textarea name="instructions" rows={2} required maxLength={500} /></label>
          <label className="col-span-3">标准答案
            <input name="answer" required maxLength={256} autoComplete="off" spellCheck={false} aria-describedby="matching" />
          </label>
          <label className="case-option"><input name="ignoreCase" type="checkbox" />忽略大小写</label>
          <p id="matching" className="col-span-4">默认逐字匹配，保留首尾空格。勾选后题面会自动说明大小写规则。</p>
        </fieldset>
        <div className="editor-actions flex items-center gap-3">
          {error && <p role="alert">{error}</p>}
          <Button type="button" variant="quiet" disabled={pending} onClick={onDismiss}>取消</Button>
          <Button type="submit" disabled={pending}>{pending ? '正在发布…' : '确认发布'}</Button>
        </div>
      </form>
    </dialog>
  )
}
