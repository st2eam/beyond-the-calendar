import { useId, useLayoutEffect, useRef, useState } from 'react'
import { chapterColorOptions, chapterPalette } from '../chapter-palette'
import type { Chapter } from '../storage'
import { Button } from './beui/controls'

const arrowOffsets: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -4, ArrowDown: 4 }

export function ChapterColorPicker({ chapter, disabled, onChange }: {
  chapter: Chapter
  disabled: boolean
  onChange: (color: Chapter['color']) => void
}) {
  const id = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [openAbove, setOpenAbove] = useState(false)

  useLayoutEffect(() => {
    if (!open) return
    const root = rootRef.current
    const bounds = triggerRef.current?.getBoundingClientRect()
    const panelHeight = panelRef.current?.offsetHeight ?? 0
    if (bounds) {
      const spaceBelow = window.innerHeight - bounds.bottom
      setOpenAbove(spaceBelow < panelHeight && bounds.top > spaceBelow)
    }
    const active = root?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]')
      ?? root?.querySelector<HTMLButtonElement>('.chapter-color-option')
    active?.focus({ preventScroll: true })

    function closeOutside(event: PointerEvent) {
      if (event.target instanceof Node && !root?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', closeOutside)
    return () => document.removeEventListener('pointerdown', closeOutside)
  }, [open])

  function closeAndFocusTrigger() {
    setOpen(false)
    triggerRef.current?.focus({ preventScroll: true })
  }

  return (
    <div
      className="chapter-color-picker"
      ref={rootRef}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
      }}
      onKeyDown={(event) => {
        if (!open || event.key !== 'Escape') return
        event.preventDefault()
        closeAndFocusTrigger()
      }}
    >
      <Button
        className="chapter-color-trigger"
        ref={triggerRef}
        aria-label={`更改「${chapter.title}」的章节底色，当前${chapterPalette[chapter.color]?.label ?? '未设置'}`}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-disabled={disabled || undefined}
        onClick={() => {
          if (!disabled) setOpen((visible) => !visible)
        }}
      >
        <span className="chapter-swatch" style={{ backgroundColor: chapterPalette[chapter.color]?.fill }} aria-hidden="true" />
      </Button>
      {open && (
        <div
          className={`chapter-color-panel${openAbove ? ' opens-above' : ''}`}
          ref={panelRef}
          id={id}
          role="group"
          aria-label="章节底色"
          onKeyDown={(event) => {
            const offset = arrowOffsets[event.key]
            if (offset === undefined && event.key !== 'Home' && event.key !== 'End') return
            const options = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('button')]
            const focused = options.indexOf(event.target as HTMLButtonElement)
            const index = event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1
              : (focused + offset + options.length) % options.length
            event.preventDefault()
            options[index]?.focus()
          }}
        >
          {chapterColorOptions.map((color) => (
            <Button
              key={color}
              className="chapter-color-option"
              aria-label={chapterPalette[color].label}
              aria-pressed={chapter.color === color}
              onClick={() => {
                closeAndFocusTrigger()
                if (chapter.color !== color) onChange(color)
              }}
            >
              <span className="chapter-swatch" style={{ backgroundColor: chapterPalette[color].fill }} aria-hidden="true" />
            </Button>
          ))}
        </div>
      )}
    </div>
  )
}
