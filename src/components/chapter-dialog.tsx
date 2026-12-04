import { CloseOutlined } from '@ant-design/icons'
import { useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { formatChapterDate, type ChapterSuggestion } from '../chapter-recommendations'
import { chapterColorOptions, chapterPalette } from '../chapter-palette'
import type { Chapter } from '../storage'
import { Button } from './beui/controls'

export type ChapterDraft = {
  title: string
  start: string
  end: string
  description: string
  color: Chapter['color']
}

function SuggestedDates({ suggestion }: { suggestion: ChapterSuggestion }) {
  const { start, end, startEstimated, endEstimated } = suggestion
  return (
    <span className="chapter-suggestion-dates">
      <time dateTime={startEstimated ? start.slice(0, 7) : start}>{formatChapterDate(start, startEstimated)}</time>
      {start !== end && <> 至 <time dateTime={endEstimated ? end.slice(0, 7) : end}>{formatChapterDate(end, endEstimated)}</time></>}
    </span>
  )
}

export function ChapterDialog({ suggestions, defaultColor, chapter, onClose, onSave, onDelete }: {
  suggestions: ChapterSuggestion[]
  defaultColor: Chapter['color']
  chapter?: Chapter
  onClose: () => void
  onSave: (draft: ChapterDraft) => Promise<void>
  onDelete?: () => Promise<void>
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const titleRef = useRef<HTMLInputElement>(null)
  const savingRef = useRef(false)
  const [draft, setDraft] = useState<ChapterDraft | null>(() => chapter ? {
    ...chapter,
    end: chapter.end ?? '',
    description: chapter.description ?? '',
  } : null)
  const [usedSuggestion, setUsedSuggestion] = useState<ChapterSuggestion | null>(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const editing = draft !== null
  const dateConflict = Boolean(draft?.start && draft.end && draft.end < draft.start)

  useLayoutEffect(() => {
    const dialog = dialogRef.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  useLayoutEffect(() => {
    if (editing && !confirmingDelete) titleRef.current?.focus()
    else headingRef.current?.focus()
  }, [editing, confirmingDelete])

  function close() {
    if (savingRef.current) return
    dialogRef.current?.close()
    onClose()
  }

  function beginEdit(suggestion?: ChapterSuggestion) {
    setUsedSuggestion(suggestion ?? null)
    setError('')
    setDraft({
      title: suggestion?.title ?? '',
      start: suggestion?.start ?? '',
      end: suggestion?.end ?? '',
      description: '',
      color: defaultColor,
    })
  }

  function confirmDelete(show: boolean) {
    setError('')
    setConfirmingDelete(show)
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!draft || dateConflict || savingRef.current) return
    const title = draft.title.trim()
    if (!title || !draft.start) {
      setError('请填写章节名称和开始日期。')
      if (!title) titleRef.current?.focus()
      return
    }

    await commit(() => onSave({ ...draft, title, description: draft.description.trim() }), '暂时无法保存，请再试一次。')
  }

  async function commit(action: () => Promise<void>, failureMessage: string) {
    if (savingRef.current) return
    savingRef.current = true
    setSaving(true)
    setError('')
    try {
      await action()
    } catch {
      setError(failureMessage)
      return
    } finally {
      savingRef.current = false
      setSaving(false)
    }
    close()
  }

  return (
    <dialog
      className="modal chapter-dialog"
      ref={dialogRef}
      aria-labelledby="chapter-dialog-title"
      onCancel={(event) => {
        event.preventDefault()
        if (confirmingDelete && !savingRef.current) {
          confirmDelete(false)
          return
        }
        close()
      }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return
        const bounds = event.currentTarget.getBoundingClientRect()
        if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) close()
      }}
    >
      <Button className="modal-close" aria-label="关闭人生章节" onClick={close} disabled={saving}>
        <CloseOutlined aria-hidden="true" />
      </Button>
      <h2 id="chapter-dialog-title" ref={headingRef} tabIndex={-1}>
        {confirmingDelete ? '删除人生章节' : chapter ? '编辑人生章节' : editing ? '新增人生章节' : '人生章节'}
      </h2>
      {confirmingDelete && chapter && onDelete ? (
        <div className="chapter-delete-confirmation">
          <p>「{chapter.title}」将从章节列表和人生地图中移除。</p>
          {error && <p className="chapter-form-error" role="alert">{error}</p>}
          <div className="modal-actions">
            <Button className="ghost-button" onClick={() => confirmDelete(false)} disabled={saving}>返回编辑</Button>
            <Button className="chapter-delete-button" onClick={() => void commit(onDelete, '暂时无法删除，请再试一次。')} disabled={saving}>
              {saving ? '正在删除…' : '确认删除'}
            </Button>
          </div>
        </div>
      ) : draft ? (
        <form className="chapter-form" onSubmit={save}>
          {usedSuggestion && <p className="chapter-form-source">{usedSuggestion.evidence}。保存前可以调整日期。</p>}
          <label>
            <span>章节名称</span>
            <input ref={titleRef} required placeholder="例如：大学" value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} />
          </label>
          <div className="chapter-form-dates">
            <label>
              <span>开始日期</span>
              <input required type="date" value={draft.start} onChange={(event) => setDraft({ ...draft, start: event.target.value })} />
            </label>
            <label>
              <span>结束日期（可留空）</span>
              <input
                type="date"
                value={draft.end}
                onChange={(event) => setDraft({ ...draft, end: event.target.value })}
                aria-invalid={dateConflict || undefined}
                aria-describedby={dateConflict ? 'chapter-date-conflict' : undefined}
              />
            </label>
          </div>
          {dateConflict && <p className="chapter-form-error" id="chapter-date-conflict" role="alert">结束日期早于开始日期，请调整后保存。</p>}
          <label>
            <span>一句话描述（可选）</span>
            <input value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} />
          </label>
          <fieldset className="chapter-color-field">
            <legend>章节底色</legend>
            <div className="chapter-color-options">
              {chapterColorOptions.map((color) => (
                <label key={color}>
                  <input
                    type="radio"
                    name="chapter-color"
                    value={color}
                    aria-label={chapterPalette[color].label}
                    checked={draft.color === color}
                    onChange={() => setDraft({ ...draft, color })}
                  />
                  <span>
                    <i className="chapter-swatch" style={{ backgroundColor: chapterPalette[color].fill }} aria-hidden="true" />
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          {error && <p className="chapter-form-error" role="alert">{error}</p>}
          <div className="modal-actions chapter-editor-actions">
            {onDelete && <Button className="chapter-delete-link" onClick={() => confirmDelete(true)} disabled={saving}>删除章节</Button>}
            <Button className="ghost-button" onClick={chapter ? close : () => setDraft(null)} disabled={saving}>{chapter ? '取消' : '返回推荐'}</Button>
            <Button className="primary-button" type="submit" disabled={dateConflict || saving}>{saving ? '正在保存…' : '保存章节'}</Button>
          </div>
        </form>
      ) : (
        <>
          <div className="chapter-recommendation-heading">
            <h3>推荐章节</h3>
            <Button className="outline-button" onClick={() => beginEdit()}>手动新建</Button>
          </div>
          {suggestions.length ? (
            <ul className="chapter-suggestions">
              {suggestions.map((suggestion) => (
                <li key={suggestion.id}>
                  <div className="chapter-suggestion-copy">
                    <h4>{suggestion.title}{suggestion.end < suggestion.start && <span className="chapter-suggestion-conflict">待确认</span>}</h4>
                    <SuggestedDates suggestion={suggestion} />
                    <span className="chapter-suggestion-evidence">{suggestion.evidence}</span>
                  </div>
                  <Button className="outline-button" aria-label={`使用建议：${suggestion.title}，${suggestion.start}`} onClick={() => beginEdit(suggestion)}>使用建议</Button>
                </li>
              ))}
            </ul>
          ) : <p className="chapter-suggestion-empty">暂无新的章节推荐。你可以手动新建，或给几天记录添加同一个标签。</p>}
        </>
      )}
    </dialog>
  )
}
