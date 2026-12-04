import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ChangeEvent, MouseEvent, PointerEvent as ReactPointerEvent } from 'react'
import {
  ArrowRightOutlined,
  BellOutlined,
  BookOutlined,
  CameraOutlined,
  CheckOutlined,
  CloseOutlined,
  EnvironmentOutlined,
  EditOutlined,
  SettingOutlined,
  TagsOutlined,
} from '@ant-design/icons'
import {
  addYears,
  buildLifeMap,
  compressImage,
  formatChineseDate,
  formatLifeDay,
  getNextImportantDate,
  indexImportantDays,
  isoDate,
  loadSnapshot,
  parseDate,
  saveSnapshot,
  updateChapters,
  type Chapter,
  type DailyRecord,
  type ImportantDay,
  type ImportantDayType,
  type LifeSnapshot,
  type Mood,
} from './storage'
import { getChinaHolidayName, isWeekendDate } from './holidays'
import { Button, Checkbox } from './components/beui/controls'
import { BirthDatePicker, isValidBirthDate } from './components/beui/birth-date-picker'
import { recommendChapters } from './chapter-recommendations'
import { ChapterDialog, type ChapterDraft } from './components/chapter-dialog'
import { ChapterColorPicker } from './components/chapter-color-picker'
import { ImportantDaySuggestions } from './components/important-day-suggestions'
import { recommendImportantDays, shuffleImportantDaySuggestions, type ImportantDaySuggestion } from './important-day-recommendations'
import { chapterColorOptions, chapterPalette } from './chapter-palette'

const moods: Mood[] = ['平静', '明亮', '充实', '疲惫', '低落']

const blankRecord = (date: string): DailyRecord => ({
  id: crypto.randomUUID(), date, note: '', mood: '', tags: [], people: [], location: '', important: false, photos: [], updatedAt: Date.now(), version: 1,
})

const blankImportantDay: Omit<ImportantDay, 'id'> = {
  title: '', date: '', type: 'once', time: '09:00', timezone: Intl.DateTimeFormat().resolvedOptions().timeZone, reminderOffsets: [0],
}

function todayIso() {
  return isoDate(new Date())
}

const mapColumns = 53
const mapInset = 4
const mapViewportHeight = 520
const mapTooltipWidth = 224
const mapOverscanRows = 14

type MapLocation = { date: string }

const LifeContributionMap = memo(function LifeContributionMap({ rows, today, selectedDate, records, chapters, importantDaysByDate, holidayDates, showHolidays, showWeekends, location, onLocationComplete, onSelect }: {
  rows: ReturnType<typeof buildLifeMap>
  today: string
  selectedDate: string
  records: Record<string, DailyRecord>
  chapters: Chapter[]
  importantDaysByDate: Map<string, ImportantDay[]>
  holidayDates: Map<string, string>
  showHolidays: boolean
  showWeekends: boolean
  location: MapLocation | null
  onLocationComplete: (location: MapLocation) => void
  onSelect: (date: string) => void
}) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const baseCanvasRef = useRef<HTMLCanvasElement>(null)
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null)
  const overlayContextRef = useRef<CanvasRenderingContext2D | null>(null)
  const hoverPaintRef = useRef<{ x: number; y: number; size: number } | null>(null)
  const [scrollTop, setScrollTop] = useState(0)
  const scrollFrameRef = useRef<number | null>(null)
  const [measuredWidth, setMeasuredWidth] = useState(0)
  const [finePointer, setFinePointer] = useState(false)
  const [touchCapable, setTouchCapable] = useState(false)
  const [zoom, setZoom] = useState(1)
  const [hovered, setHovered] = useState<{ date: string; x: number; y: number } | null>(null)
  const pointersRef = useRef(new Map<number, { x: number; y: number }>())
  const pinchRef = useRef<{ distance: number; zoom: number } | null>(null)
  const suppressClickRef = useRef(false)
  const suppressClickTimeoutRef = useRef<number | null>(null)
  const dates = useMemo(() => rows.flatMap(({ cells }) => cells), [rows])
  const chaptersByPriority = useMemo(() => [...chapters].reverse(), [chapters])
  const chapterAt = useCallback((date: string) => chaptersByPriority.find(
    (chapter) => date >= chapter.start && date <= (chapter.end || today),
  ), [chaptersByPriority, today])
  const width = measuredWidth || 900
  const rowCount = Math.ceil(dates.length / mapColumns)
  const gap = width < 400 ? 1 : width < 640 ? 2 : 3
  const availableStep = (width - 2 * mapInset + gap) / mapColumns
  const baseCellSize = Math.max(3, Math.min(22, Math.floor(availableStep - gap)))
  const cellSize = Math.floor(baseCellSize * zoom)
  const step = cellSize + gap
  const canvasWidth = Math.max(width, 2 * mapInset + mapColumns * step - gap)
  const totalHeight = Math.max(0, rowCount * step - gap) + 2 * mapInset
  const firstRow = Math.min(Math.max(0, rowCount - 1), Math.max(0, Math.floor(scrollTop / step) - mapOverscanRows))
  const endRow = Math.min(rowCount, Math.ceil((scrollTop + mapViewportHeight) / step) + mapOverscanRows)
  const visibleOffset = firstRow * step
  const visibleCanvasHeight = Math.max(0, (endRow - firstRow) * step - gap) + 2 * mapInset

  useEffect(() => {
    if (!scrollRef.current) return
    const observer = new ResizeObserver(([entry]) => setMeasuredWidth(Math.max(1, Math.floor(entry.contentRect.width))))
    observer.observe(scrollRef.current)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const scroll = scrollRef.current
    if (!location || !scroll || !measuredWidth) return
    const index = dates.indexOf(location.date)
    if (index !== -1) {
      const row = Math.floor(index / mapColumns)
      const column = index % mapColumns
      const halfCell = mapInset + cellSize / 2
      scroll.scrollTo({
        top: row * step + halfCell - scroll.clientHeight / 2,
        left: column * step + halfCell - scroll.clientWidth / 2,
      })
      setScrollTop(scroll.scrollTop)
      scroll.scrollIntoView({ block: 'center', inline: 'nearest' })
      scroll.focus({ preventScroll: true })
    }
    onLocationComplete(location)
  }, [cellSize, dates, location, measuredWidth, onLocationComplete, step])

  useEffect(() => {
    const query = window.matchMedia('(hover: hover) and (pointer: fine)')
    const updatePointer = () => setFinePointer(query.matches)
    updatePointer()
    query.addEventListener?.('change', updatePointer)
    return () => query.removeEventListener?.('change', updatePointer)
  }, [])

  useEffect(() => {
    setTouchCapable(window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0)
    return () => {
      if (suppressClickTimeoutRef.current !== null) window.clearTimeout(suppressClickTimeoutRef.current)
    }
  }, [])

  useEffect(() => () => {
    if (scrollFrameRef.current !== null) cancelAnimationFrame(scrollFrameRef.current)
  }, [])

  useEffect(() => {
    const canvas = baseCanvasRef.current
    if (!canvas) return
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5)
    canvas.width = Math.ceil(canvasWidth * ratio)
    canvas.height = Math.ceil(visibleCanvasHeight * ratio)
    canvas.style.width = `${canvasWidth}px`
    canvas.style.height = `${visibleCanvasHeight}px`
    const context = canvas.getContext('2d')
    if (!context) return
    context.setTransform(ratio, 0, 0, ratio, 0, 0)
    const palette = getComputedStyle(canvas)
    const pastColor = palette.getPropertyValue('--map-past').trim()
    const newYearColor = palette.getPropertyValue('--map-new-year').trim()
    const holidayColor = palette.getPropertyValue('--map-holiday').trim()

    const drawCell = (x: number, y: number, date: string) => {
      const record = records[date]
      const isToday = date === today
      const isSelected = date === selectedDate
      const isImportant = importantDaysByDate.has(date) || Boolean(record?.important)
      const isNewYear = date.endsWith('-01-01')
      const holiday = showHolidays ? holidayDates.get(date) : undefined
      const weekend = showWeekends && isWeekendDate(date)
      const dayColor = isToday ? '#c96f4f' : record ? '#728b6d' : undefined
      const chapter = holiday || (date < today && !isNewYear && !dayColor) ? chapterAt(date) : undefined
      const chapterColors = chapter ? chapterPalette[chapter.color] : undefined
      const holidayFill = holiday ? chapterColors?.holidayFill ?? holidayColor : undefined
      const primaryColor = isNewYear ? newYearColor : holidayFill ?? dayColor
      const secondaryColor = isNewYear && holidayFill ? holidayFill : isNewYear || holidayFill ? dayColor : undefined
      const chapterFill = date < today ? chapterColors?.fill : undefined
      context.fillStyle = primaryColor ?? chapterFill ?? (date < today ? pastColor : 'rgba(37,61,50,.1)')
      if (primaryColor && secondaryColor) {
        const split = context.createLinearGradient(x, y, x + cellSize, y + cellSize)
        split.addColorStop(.45, primaryColor)
        split.addColorStop(.55, secondaryColor)
        context.fillStyle = split
      }
      context.fillRect(x, y, cellSize, cellSize)
      if (weekend) {
        context.fillStyle = 'rgba(37,61,50,.1)'
        context.fillRect(x, y, cellSize, cellSize)
      }
      if (isNewYear && holiday && dayColor) {
        context.strokeStyle = dayColor
        context.lineWidth = 1
        context.strokeRect(x + .5, y + .5, cellSize - 1, cellSize - 1)
      }
      if (isImportant) {
        context.strokeStyle = '#c96f4f'
        context.lineWidth = 1
        context.strokeRect(x - .5, y - .5, cellSize + 1, cellSize + 1)
      }
      if (isSelected) {
        context.strokeStyle = '#c96f4f'
        context.lineWidth = 1.5
        context.strokeRect(x - 2, y - 2, cellSize + 4, cellSize + 4)
      }
    }

    const start = firstRow * mapColumns
    const end = Math.min(endRow * mapColumns, dates.length)
    for (let index = start; index < end; index += 1) {
      const slot = index - start
      const column = slot % mapColumns
      const row = Math.floor(slot / mapColumns)
      drawCell(mapInset + column * step, mapInset + row * step, dates[index])
    }
  }, [canvasWidth, cellSize, chapterAt, dates, endRow, firstRow, holidayDates, importantDaysByDate, records, selectedDate, showHolidays, showWeekends, step, today, visibleCanvasHeight])

  useEffect(() => {
    const canvas = overlayCanvasRef.current
    if (!canvas) return
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5)
    canvas.width = Math.ceil(canvasWidth * ratio)
    canvas.height = Math.ceil(visibleCanvasHeight * ratio)
    canvas.style.width = `${canvasWidth}px`
    canvas.style.height = `${visibleCanvasHeight}px`
    const context = canvas.getContext('2d')
    if (!context) return
    overlayContextRef.current = context
    context.setTransform(ratio, 0, 0, ratio, 0, 0)
    context.clearRect(0, 0, canvasWidth, visibleCanvasHeight)
    hoverPaintRef.current = null
    setHovered(null)
  }, [canvasWidth, step, visibleCanvasHeight, visibleOffset])

  function handleScroll() {
    if (scrollFrameRef.current !== null) return
    scrollFrameRef.current = requestAnimationFrame(() => {
      scrollFrameRef.current = null
      setScrollTop(scrollRef.current?.scrollTop ?? 0)
    })
  }

  function pinchDistance() {
    const points = [...pointersRef.current.values()]
    if (points.length < 2) return 0
    return Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y)
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLCanvasElement>) {
    if (event.pointerType !== 'touch') return
    event.currentTarget.setPointerCapture(event.pointerId)
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (pointersRef.current.size === 2) {
      const distance = pinchDistance()
      if (distance > 0) pinchRef.current = { distance, zoom }
    }
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLCanvasElement>) {
    if (event.pointerType !== 'touch' || !pointersRef.current.has(event.pointerId)) return
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (pointersRef.current.size < 2 || !pinchRef.current) return
    event.preventDefault()
    const distance = pinchDistance()
    if (!distance) return
    const nextZoom = Math.min(3, Math.max(1, pinchRef.current.zoom * distance / pinchRef.current.distance))
    if (Math.abs(nextZoom - pinchRef.current.zoom) > .04) {
      suppressClickRef.current = true
      if (suppressClickTimeoutRef.current !== null) window.clearTimeout(suppressClickTimeoutRef.current)
      suppressClickTimeoutRef.current = window.setTimeout(() => { suppressClickRef.current = false }, 450)
    }
    setZoom(nextZoom)
  }

  function handlePointerEnd(event: ReactPointerEvent<HTMLCanvasElement>) {
    if (event.pointerType !== 'touch') return
    pointersRef.current.delete(event.pointerId)
    if (pointersRef.current.size < 2) pinchRef.current = null
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
  }

  function cellAtPoint(x: number, y: number) {
    const localX = x - mapInset
    const localY = y - mapInset
    if (localX < 0 || localY < 0 || localX % step >= cellSize || localY % step >= cellSize) return null

    const column = Math.floor(localX / step)
    const row = Math.floor(localY / step)
    if (column >= mapColumns) return null

    const date = dates[(firstRow + row) * mapColumns + column]
    return date ? { date, x: mapInset + column * step, y: mapInset + row * step } : null
  }

  function paintHover(cell: ReturnType<typeof cellAtPoint>) {
    const context = overlayContextRef.current
    if (!context) return
    const previous = hoverPaintRef.current
    if (previous) context.clearRect(previous.x - 4, previous.y - 4, previous.size + 8, previous.size + 8)
    hoverPaintRef.current = null
    if (!cell) return

    context.strokeStyle = '#253d32'
    context.lineWidth = 2
    context.strokeRect(cell.x - 2, cell.y - 2, cellSize + 4, cellSize + 4)
    hoverPaintRef.current = { x: cell.x, y: cell.y, size: cellSize }
  }

  function handleMove(event: MouseEvent<HTMLCanvasElement>) {
    if (!finePointer) return
    const cell = cellAtPoint(event.nativeEvent.offsetX, event.nativeEvent.offsetY)
    if (!cell) {
      handleLeave()
      return
    }
    if (hovered?.date === cell.date) return
    paintHover(cell)
    setHovered({ date: cell.date, x: cell.x, y: cell.y + visibleOffset })
  }

  function handleClick(event: MouseEvent<HTMLCanvasElement>) {
    if (suppressClickRef.current) {
      suppressClickRef.current = false
      return
    }
    const cell = cellAtPoint(event.nativeEvent.offsetX, event.nativeEvent.offsetY)
    if (cell) onSelect(cell.date)
  }

  function handleLeave() {
    paintHover(null)
    setHovered(null)
  }

  const hoveredRecord = hovered ? records[hovered.date] : undefined
  const hoveredChapter = hovered ? chapterAt(hovered.date) : undefined
  const hoveredHoliday = hovered && showHolidays ? holidayDates.get(hovered.date) : undefined
  const hoveredEvents = hovered ? importantDaysByDate.get(hovered.date) : undefined
  const showTooltipAbove = hovered && hovered.y - scrollTop > Math.min(mapViewportHeight, totalHeight) - 120
  return (
    <div className="contribution-frame">
      <div className="contribution-summary">
        <span><b>{rows.length} 年</b> · 每一格是一日</span>
        {touchCapable ? (
          <button className={`map-zoom-hint${zoom > 1 ? ' active' : ''}`} type="button" onClick={() => setZoom(1)} aria-label={zoom > 1 ? '恢复格点大小' : '双指展开可放大格点'}>
            {zoom > 1 ? `${Math.round(zoom * 100)}% · 点此还原` : '双指展开放大'}
          </button>
        ) : <span>上下滚动浏览日期</span>}
      </div>
      <div
        className="contribution-scroll"
        ref={scrollRef}
        onScroll={handleScroll}
        role="region"
        aria-label={`人生格点地图，当前日期 ${formatChineseDate(selectedDate)}`}
        tabIndex={0}
      >
        <div className="contribution-canvas-stack" style={{ width: canvasWidth, height: totalHeight }}>
          <canvas ref={baseCanvasRef} className="contribution-base" style={{ top: visibleOffset }} aria-hidden="true" />
          <canvas
            ref={overlayCanvasRef}
            className="contribution-overlay"
            style={{ top: visibleOffset }}
            onMouseMove={finePointer ? handleMove : undefined}
            onMouseLeave={finePointer ? handleLeave : undefined}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
            onClick={handleClick}
            role="img"
            aria-label="人生格点，日期从左到右连续排列，再接到下一行。浅绿色标记普通已度过日期，蓝色标记每年的一月一日，节假日在章节内用对应深色，在章节外用深绿色。点击格点打开当天记录，也可使用日期列表。"
          />
          {hovered && (
            <div
              className="map-hovercard"
              style={{
                width: Math.min(mapTooltipWidth, canvasWidth),
                left: Math.max(0, Math.min(hovered.x + 14, canvasWidth - mapTooltipWidth)),
                top: showTooltipAbove ? undefined : Math.max(hovered.y - 18, 8),
                bottom: showTooltipAbove ? totalHeight - hovered.y + 8 : undefined,
              }}
              role="tooltip"
            >
              <b>{formatChineseDate(hovered.date)}</b>
              {hoveredHoliday && <span className="holiday-label">{hoveredHoliday} · 法定节假日</span>}
              {hoveredChapter && <span>人生章节 · {hoveredChapter.title}</span>}
              {hoveredEvents?.length ? (
                <ul className="map-hover-events" aria-label="当天的重要日子">
                  {hoveredEvents.map((event) => <li key={event.id}>{event.title.trim() || '重要日子'}</li>)}
                </ul>
              ) : hoveredRecord?.important ? (
                <div className="map-hover-note">{hoveredRecord.note?.trim() || '已标记为重要日子'}</div>
              ) : (
                <span>{hoveredRecord ? '已有记录' : hovered.date === today ? '今天' : hovered.date < today ? '走过的一天' : '尚未抵达'}</span>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
})

function App() {
  const settingsDialogRef = useRef<HTMLDialogElement>(null)
  const importantDialogRef = useRef<HTMLDialogElement>(null)
  const importantTitleRef = useRef<HTMLInputElement>(null)
  const importantDateRef = useRef<HTMLInputElement>(null)
  const chapterEntryRef = useRef<HTMLButtonElement>(null)
  const recordHeadingRef = useRef<HTMLHeadingElement>(null)
  const jumpToRecordRef = useRef(false)
  const [snapshot, setSnapshot] = useState<LifeSnapshot | null>(null)
  const [selectedDate, setSelectedDateState] = useState(todayIso())
  const activeDayRef = useRef({ date: selectedDate })
  const setSelectedDate = useCallback((date: string) => {
    if (activeDayRef.current.date === date) return
    // A return visit to the same date is a new editing session.
    activeDayRef.current = { date }
    setSelectedDateState(date)
  }, [])
  const [recordDraft, setDraftRecord] = useState<DailyRecord | null>(null)
  const draftRecord = recordDraft?.date === selectedDate ? recordDraft : null
  const [tagInput, setTagInput] = useState('')
  const [showSettings, setShowSettings] = useState(false)
  const [showChapters, setShowChapters] = useState(false)
  const [editedChapter, setEditedChapter] = useState<Chapter | undefined>()
  const [savingChapterColor, setSavingChapterColor] = useState(false)
  const [showImportantDays, setShowImportantDays] = useState(false)
  const [importantSuggestionSeed, setImportantSuggestionSeed] = useState(0)
  const [showListView, setShowListView] = useState(false)
  const [mapLocation, setMapLocation] = useState<MapLocation | null>(null)
  const [showHolidays, setShowHolidays] = useState(true)
  const [showWeekends, setShowWeekends] = useState(false)
  const [draftBirthDate, setDraftBirthDate] = useState('')
  const [importantDraft, setImportantDraft] = useState(blankImportantDay)
  const [savingImportantDay, setSavingImportantDay] = useState(false)
  const [importantSaveError, setImportantSaveError] = useState('')
  const [notice, setNotice] = useState('')
  const [hydrated, setHydrated] = useState(false)

  useEffect(() => {
    loadSnapshot().then((loaded) => {
      setSnapshot(loaded)
      setDraftBirthDate(loaded.birthDate)
      setHydrated(true)
    })
  }, [])

  const birthDate = snapshot?.birthDate ?? ''
  const today = todayIso()
  const canSaveBirthDate = isValidBirthDate(draftBirthDate, today)
  const chapterSuggestions = useMemo(() => showChapters && snapshot ? recommendChapters(snapshot, today) : [], [showChapters, snapshot, today])
  const importantSuggestions = useMemo(() => showImportantDays && snapshot
    ? shuffleImportantDaySuggestions(recommendImportantDays(snapshot, today), importantSuggestionSeed)
    : [], [importantSuggestionSeed, showImportantDays, snapshot, today])
  const rows = useMemo(() => birthDate ? buildLifeMap(birthDate) : [], [birthDate])
  const todayLifeDay = birthDate ? formatLifeDay(birthDate) : 0
  const selectedRecord = snapshot?.records[selectedDate]
  const selectedIsInMap = Boolean(birthDate && selectedDate >= birthDate && selectedDate < isoDate(addYears(parseDate(birthDate), 100)))
  const importantDaysByDate = useMemo(
    () => indexImportantDays(rows, snapshot?.importantDays ?? []), [rows, snapshot?.importantDays],
  )
  const holidayDates = useMemo(() => {
    const dates = new Map<string, string>()
    rows.forEach((row) => row.cells.forEach((date) => {
      const name = getChinaHolidayName(date)
      if (name) dates.set(date, name)
    }))
    return dates
  }, [rows])
  const nextImportantDays = useMemo(() => (snapshot?.importantDays ?? []).filter((item) => item.type !== 'elapsed').map((item) => ({ item, date: getNextImportantDate(item) })).sort((a, b) => a.date.getTime() - b.date.getTime()), [snapshot])

  useEffect(() => {
    setDraftRecord(selectedRecord ?? blankRecord(selectedDate))
  }, [selectedDate, selectedRecord])

  useEffect(() => {
    if (!notice) return
    const timeout = window.setTimeout(() => setNotice(''), 2600)
    return () => window.clearTimeout(timeout)
  }, [notice])

  useEffect(() => {
    const dialog = settingsDialogRef.current
    if (!dialog) return
    if (showSettings && !dialog.open) dialog.showModal()
    else if (!showSettings && dialog.open) dialog.close()
  }, [showSettings, hydrated])

  useEffect(() => {
    const dialog = importantDialogRef.current
    if (!dialog) return
    if (showImportantDays && !dialog.open) dialog.showModal()
    else if (!showImportantDays && dialog.open) dialog.close()
  }, [showImportantDays, hydrated])

  async function persist(next: LifeSnapshot, message?: string) {
    setSnapshot(next)
    await saveSnapshot(next)
    if (message) setNotice(message)
  }

  const focusRecordHeading = useCallback(() => {
    const heading = recordHeadingRef.current
    heading?.focus({ preventScroll: true })
    heading?.scrollIntoView({ block: 'start' })
  }, [])

  const selectDate = useCallback((date: string) => {
    if (date === selectedDate) {
      focusRecordHeading()
      return
    }
    jumpToRecordRef.current = true
    setSelectedDate(date)
  }, [focusRecordHeading, selectedDate, setSelectedDate])

  function locateDateOnMap(start: string, end = start) {
    const firstMapDate = rows[0]?.cells[0]
    const date = firstMapDate && start < firstMapDate ? firstMapDate : start
    if (date > end || !rows.some((row) => row.year === Number(date.slice(0, 4)) && row.cells.includes(date))) {
      setNotice('这个日期范围没有可定位的人生格点')
      return
    }
    jumpToRecordRef.current = false
    setSelectedDate(date)
    setShowListView(false)
    setMapLocation({ date })
  }

  const completeMapLocation = useCallback((location: MapLocation) => {
    setMapLocation((current) => current === location ? null : current)
  }, [])

  useEffect(() => {
    if (!jumpToRecordRef.current) return
    jumpToRecordRef.current = false
    focusRecordHeading()
  }, [focusRecordHeading, selectedDate])

  async function saveBirthDate() {
    if (!canSaveBirthDate || !snapshot) return
    const next = { ...snapshot, birthDate: draftBirthDate }
    await persist(next, '人生地图已展开')
    const firstDate = today >= draftBirthDate ? today : draftBirthDate
    setSelectedDate(firstDate)
    setShowSettings(false)
  }

  function closeBirthDateSettings() {
    setDraftBirthDate(birthDate)
    setShowSettings(false)
  }

  async function saveRecord() {
    if (!snapshot || !draftRecord || draftRecord.date !== activeDayRef.current.date) return
    const meaningful = draftRecord.note.trim() || draftRecord.mood || draftRecord.tags.length || draftRecord.people.length || draftRecord.location || draftRecord.photos.length || draftRecord.important
    const records = { ...snapshot.records }
    if (!meaningful) delete records[selectedDate]
    else records[selectedDate] = { ...draftRecord, note: draftRecord.note.trim(), updatedAt: Date.now(), version: (records[selectedDate]?.version ?? 0) + 1 }
    await persist({ ...snapshot, records }, '这一天已经留下')
  }

  function updateDraft(update: (current: DailyRecord) => DailyRecord, date = selectedDate) {
    setDraftRecord((current) => current?.date === date ? update(current) : current)
  }

  function addTag() {
    const value = tagInput.trim()
    if (!draftRecord || !value || draftRecord.tags.includes(value)) return
    updateDraft((current) => current.tags.includes(value) ? current : { ...current, tags: [...current.tags, value] })
    setTagInput('')
  }

  async function addPhotos(event: ChangeEvent<HTMLInputElement>) {
    const day = activeDayRef.current
    const files = Array.from(event.currentTarget.files ?? [])
    event.currentTarget.value = ''
    if (!draftRecord || draftRecord.date !== day.date || !files.length) return

    const batch = files.slice(0, 9 - draftRecord.photos.length)
    if (!batch.length) return
    try {
      const photos = await Promise.all(batch.map((file) => compressImage(file)))
      if (activeDayRef.current !== day) return
      updateDraft((current) => ({ ...current, photos: [...current.photos, ...photos].slice(0, 9) }), day.date)
    } catch {
      if (activeDayRef.current === day) setNotice('照片处理失败，请重试')
    }
  }

  function closeChapters() {
    setShowChapters(false)
    setEditedChapter(undefined)
  }

  async function changeChapters(update: (chapters: Chapter[]) => Chapter[], message: string) {
    const chapters = await updateChapters(update)
    setSnapshot((current) => current && { ...current, chapters })
    setNotice(message)
  }

  async function saveChapter(draft: ChapterDraft) {
    const chapter: Chapter = {
      ...draft,
      id: editedChapter?.id ?? crypto.randomUUID(),
      end: draft.end || undefined,
    }
    const id = editedChapter?.id
    await changeChapters((chapters) => id
      ? chapters.map((existing) => existing.id === id ? chapter : existing)
      : [...chapters, chapter], id ? '人生章节已更新' : '人生章节已保存')
  }

  async function deleteChapter(id: string) {
    await changeChapters((chapters) => chapters.filter((chapter) => chapter.id !== id), '人生章节已删除')
    requestAnimationFrame(() => chapterEntryRef.current?.focus({ preventScroll: true }))
  }

  async function updateChapterColor(id: string, color: Chapter['color']) {
    if (savingChapterColor) return
    setSavingChapterColor(true)
    try {
      await changeChapters((chapters) => chapters.map((chapter) => chapter.id === id ? { ...chapter, color } : chapter), '章节颜色已保存')
    } catch {
      setNotice('颜色暂时无法保存，请再试一次')
    } finally {
      setSavingChapterColor(false)
    }
  }

  function adoptImportantDay(suggestion: ImportantDaySuggestion) {
    setImportantDraft({ ...blankImportantDay, title: suggestion.title, date: suggestion.date ?? '' })
    if (suggestion.date) importantTitleRef.current?.focus()
    else importantDateRef.current?.focus()
  }

  function closeImportantDays() {
    if (savingImportantDay) return
    setImportantSaveError('')
    setShowImportantDays(false)
  }

  function openImportantDays() {
    setImportantSuggestionSeed(Math.floor(Math.random() * 0x100000000))
    setShowImportantDays(true)
  }

  async function createImportantDay() {
    const title = importantDraft.title.trim()
    if (!snapshot || !title || !importantDraft.date || savingImportantDay) return
    const importantDay: ImportantDay = { ...importantDraft, title, id: crypto.randomUUID() }
    const next = { ...snapshot, importantDays: [...snapshot.importantDays, importantDay] }
    setSavingImportantDay(true)
    setImportantSaveError('')
    try {
      await saveSnapshot(next)
      setSnapshot(next)
      setImportantDraft(blankImportantDay)
      setShowImportantDays(false)
      setNotice('重要日子已记下')
    } catch {
      setImportantSaveError('重要日子暂时无法保存，请再试一次。')
    } finally {
      setSavingImportantDay(false)
    }
  }

  async function removeImportantDay(id: string) {
    if (!snapshot) return
    await persist({ ...snapshot, importantDays: snapshot.importantDays.filter((item) => item.id !== id) }, '重要日子已移除')
  }

  if (!hydrated || !snapshot) return <main className="loading-shell"><span className="loading-mark" /><p>正在展开你的时间地图…</p></main>

  return (
      <main className="app-shell">
      <header className="topbar">
        <div className="brand-lockup"><span className="brand-mark" aria-hidden="true"><i /><i /><i /><i /></span><div><p className="eyebrow">BEYOND THE CALENDAR</p><h1>日历之外</h1></div></div>
        <div className="topbar-actions"><span className="local-badge"><span /> 本地保存</span><Button className="icon-button" aria-label="打开设置" onClick={() => setShowSettings(true)}><SettingOutlined aria-hidden="true" /></Button></div>
      </header>

      {!birthDate ? (
        <section className="welcome-panel">
          <div className="welcome-copy">
            <h2>把每一天，<br /><em>保存成一个可以回望的格点。</em></h2>
            <p className="welcome-text">从出生日期开始，日历之外会为你铺开一张属于自己的百年地图。过去、此刻，以及尚未抵达的日子，都在这里安静地等待。</p>
          </div>
          <div className="welcome-card">
            <h3>从哪一天开始？</h3>
            <p>选择你的出生日期，生成自己的人生地图。</p>
            <BirthDatePicker value={draftBirthDate} today={today} onChange={setDraftBirthDate} />
            <Button className="primary-button" onClick={saveBirthDate} disabled={!canSaveBirthDate}>
              展开我的人生地图 <ArrowRightOutlined aria-hidden="true" />
            </Button>
            <small>记录首先只保存在这台设备</small>
          </div>
        </section>
      ) : (
        <>
          <section className="hero-grid" aria-labelledby="life-overview-title">
            <div className="hero-copy">
              <h2 id="life-overview-title">你已经走过 <span><strong>{todayLifeDay.toLocaleString()}</strong> 天</span></h2>
              <p className="hero-caption">每一个小格，都是曾经真实发生过的二十四小时。</p>
            </div>
            <div className="today-note">
              <div className="note-topline"><span>今天</span><span className="note-dot" aria-hidden="true" /></div>
              <h3><time dateTime={today}>{formatChineseDate(today)}</time></h3>
              <p>{snapshot.records[today]?.note || '给今天留一点位置。'}</p>
              <Button className="text-button" onClick={() => selectDate(today)}>
                写下今天发生的事 <ArrowRightOutlined aria-hidden="true" />
              </Button>
            </div>
          </section>

          <section className="map-section" aria-labelledby="life-map-title">
            <div className="section-heading">
              <h2 id="life-map-title">人生格点</h2>
              <Button className="outline-button" aria-controls="life-map-view" onClick={() => setShowListView((visible) => !visible)}>
                {showListView ? '回到地图' : '日期列表'}
              </Button>
            </div>
            <div className="map-toolbar">
              <ul className="map-legend" aria-label="格点图例">
                <li><span className="legend-past" />走过</li>
                <li><span className="legend-record" />有记录</li>
                <li><span className="legend-today" />今天</li>
                <li><span className="legend-important" />重要日子</li>
                <li><span className="legend-new-year" />1 月 1 日</li>
                <li><span className="legend-future" />未到</li>
                {showHolidays && <li><span className="legend-holiday" />节假日</li>}
                {showWeekends && <li><span className="legend-weekend" />周末加深</li>}
              </ul>
              <div className="map-display-options" role="group" aria-label="格点显示选项">
                <Checkbox label="显示节假日" checked={showHolidays} onCheckedChange={setShowHolidays} />
                <Checkbox label="显示周末" checked={showWeekends} onCheckedChange={setShowWeekends} />
              </div>
            </div>
            {!showListView && snapshot.chapters.length > 0 && (
              <ul className="map-legend chapter-map-legend" aria-label={showHolidays ? '章节底色图例，浅色对应普通日期，深色对应节假日' : '章节底色图例'}>
                {snapshot.chapters.map((chapter) => {
                  const colors = chapterPalette[chapter.color]
                  return (
                    <li key={chapter.id}>
                      <span className="chapter-legend-swatches" aria-hidden="true">
                        <span className="chapter-swatch" style={{ backgroundColor: colors?.fill }} />
                        {showHolidays && <span className="chapter-swatch" style={{ backgroundColor: colors?.holidayFill }} />}
                      </span>
                      {chapter.title}
                    </li>
                  )
                })}
              </ul>
            )}
            <div className="map-frame" id="life-map-view">{showListView ? <div className="accessible-list" aria-label="按年份浏览人生格点">{rows.map((row) => <div className="accessible-year" key={row.year}><span>{row.year}</span><div>{row.cells.filter((date) => snapshot.records[date] || date === today || (showHolidays && holidayDates.has(date))).slice(0, 12).map((date) => <button key={date} title={showHolidays ? holidayDates.get(date) : undefined} onClick={() => selectDate(date)}>{showHolidays ? holidayDates.get(date) ?? (date === today ? '今天' : date.slice(5)) : date === today ? '今天' : date.slice(5)}</button>)}<button className="year-link" onClick={() => selectDate(row.cells[0])}>打开这一年 · {row.cells.length} 天</button></div></div>)}</div> : <LifeContributionMap rows={rows} today={today} selectedDate={selectedDate} records={snapshot.records} chapters={snapshot.chapters} importantDaysByDate={importantDaysByDate} holidayDates={holidayDates} showHolidays={showHolidays} showWeekends={showWeekends} location={mapLocation} onLocationComplete={completeMapLocation} onSelect={selectDate} />}</div></section>

          <section className="lower-grid"><div className="record-panel panel-paper" id="day-point"><div className="panel-heading"><h2 ref={recordHeadingRef} tabIndex={-1}><time dateTime={selectedDate}>{formatChineseDate(selectedDate)}</time></h2><span className="record-state">{selectedRecord ? '已留下记录' : '还没有记录'}</span></div>{!selectedIsInMap && <p className="out-of-range">这个日期还不在你的人生地图里。</p>}<textarea aria-label="这一天的记录" value={draftRecord?.note ?? ''} onChange={(event) => { const note = event.target.value; updateDraft((current) => ({ ...current, note })) }} placeholder="今天发生了什么？写给未来的自己……" /><div className="record-meta"><div className="mood-row"><span>今天的心情</span>{moods.map((mood) => <button key={mood} aria-pressed={draftRecord?.mood === mood} className={draftRecord?.mood === mood ? 'active' : ''} onClick={() => updateDraft((current) => ({ ...current, mood }))}>{mood}</button>)}</div><div className="record-field"><label htmlFor="location"><EnvironmentOutlined /> 地点</label><input id="location" value={draftRecord?.location ?? ''} onChange={(event) => { const location = event.target.value; updateDraft((current) => ({ ...current, location })) }} placeholder="今天在哪里？" /></div><div className="record-field"><label htmlFor="people"><BookOutlined /> 人物</label><input id="people" value={draftRecord?.people.join('、') ?? ''} onChange={(event) => { const people = event.target.value.split('、').map((item) => item.trim()).filter(Boolean); updateDraft((current) => ({ ...current, people })) }} placeholder="和谁一起？用顿号分隔" /></div><div className="tag-row"><span><TagsOutlined /> 标签</span><div className="tag-list">{draftRecord?.tags.map((tag) => <button key={tag} className="tag" onClick={() => updateDraft((current) => ({ ...current, tags: current.tags.filter((item) => item !== tag) }))}>#{tag} <CloseOutlined /></button>)}<input aria-label="添加标签" value={tagInput} onChange={(event) => setTagInput(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && addTag()} onBlur={addTag} placeholder="添加标签" /></div></div><div className="photo-row"><div className="photo-row-label"><CameraOutlined /> 照片</div><div className="photo-grid">{draftRecord?.photos.map((photo, index) => <div className="photo-thumb" key={`${photo.slice(0, 16)}-${index}`}><img src={photo} alt="日点照片" /><button aria-label="移除照片" onClick={() => updateDraft((current) => ({ ...current, photos: current.photos.filter((_, photoIndex) => photoIndex !== index) }))}><CloseOutlined /></button></div>)}{(draftRecord?.photos.length ?? 0) < 9 && <label className="photo-add"><CameraOutlined /><span>添加照片</span><input type="file" aria-label="添加照片" accept="image/*" multiple onChange={addPhotos} /></label>}</div></div><Checkbox className="important-toggle" label="把这一天标为重要日子" checked={draftRecord?.important ?? false} onCheckedChange={(important) => updateDraft((current) => ({ ...current, important }))} /></div><div className="record-actions"><span>保存在此设备 · {draftRecord?.photos.length ?? 0}/9 张照片</span><Button className="primary-button small" onClick={saveRecord}>保存这一天</Button></div></div>
            <aside className="side-column"><button ref={chapterEntryRef} className="feature-card chapter-card" onClick={() => setShowChapters(true)}><div><h3>人生章节</h3><p>为连续的日子，取一个名字。</p></div><ArrowRightOutlined className="feature-arrow" /></button><button className="feature-card milestone-card" onClick={openImportantDays}><div><h3>重要日子</h3><p>{snapshot.importantDays.length ? `已经记下 ${snapshot.importantDays.length} 个值得回望的日子。` : '记住那些改变了你的日子。'}</p></div><ArrowRightOutlined className="feature-arrow" /></button><div className="chapter-list">
              {snapshot.chapters.length ? snapshot.chapters.map((chapter) => (
                <div className="chapter-line" key={chapter.id}>
                  <ChapterColorPicker
                    chapter={chapter}
                    disabled={savingChapterColor}
                    onChange={(color) => void updateChapterColor(chapter.id, color)}
                  />
                  <Button
                    className="chapter-line-copy chapter-locate-button"
                    aria-label={`在地图中定位章节：${chapter.title}`}
                    onClick={() => locateDateOnMap(chapter.start, chapter.end || today)}
                  >
                    <b>{chapter.title}</b>
                    <small>{chapter.start}{chapter.end !== chapter.start && ` — ${chapter.end || '至今'}`}</small>
                  </Button>
                  <Button
                    className="chapter-edit-button"
                    aria-label={`编辑章节：${chapter.title}`}
                    disabled={savingChapterColor}
                    onClick={() => {
                      setEditedChapter(chapter)
                      setShowChapters(true)
                    }}
                  >
                    <EditOutlined aria-hidden="true" />
                  </Button>
                </div>
              )) : <p className="empty-note">你的第一章还没有命名。</p>}
            </div>
            {nextImportantDays.length > 0 && (
              <Button
                className="upcoming-note"
                aria-label={`在地图中定位重要日子：${nextImportantDays[0].item.title}`}
                onClick={() => locateDateOnMap(isoDate(nextImportantDays[0].date))}
              >
                <BellOutlined aria-hidden="true" />
                <span className="upcoming-note-copy">
                  <span>下一个重要日子</span>
                  <b>{nextImportantDays[0].item.title}</b>
                  <small>{Math.max(0, Math.ceil((nextImportantDays[0].date.getTime() - new Date().setHours(0, 0, 0, 0)) / 86400000))} 天后 · {formatChineseDate(isoDate(nextImportantDays[0].date))}</small>
                </span>
              </Button>
            )}</aside></section>
        </>
      )}

      <footer className="footer"><span>日历之外 · Beyond the Calendar</span><span>记录你走过的每一天，也看见尚未抵达的日子。</span></footer>

      <dialog
        className="modal birth-settings"
        ref={settingsDialogRef}
        aria-labelledby="settings-title"
        aria-describedby="settings-description"
        onCancel={(event) => {
          event.preventDefault()
          closeBirthDateSettings()
        }}
        onClick={(event) => {
          if (event.target !== event.currentTarget) return
          const bounds = event.currentTarget.getBoundingClientRect()
          if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) {
            closeBirthDateSettings()
          }
        }}
      >
        {showSettings && (
          <>
            <Button className="modal-close" aria-label="关闭" onClick={closeBirthDateSettings}>
              <CloseOutlined aria-hidden="true" />
            </Button>
            <h2 id="settings-title">你的出生日期</h2>
            <p id="settings-description">出生日期用于生成人生格点，记录保存在这台设备。</p>
            <BirthDatePicker value={draftBirthDate} today={today} onChange={setDraftBirthDate} />
            <div className="modal-actions">
              <Button className="ghost-button" onClick={closeBirthDateSettings}>取消</Button>
              <Button className="primary-button" onClick={saveBirthDate} disabled={!canSaveBirthDate}>保存日期</Button>
            </div>
          </>
        )}
      </dialog>

      {showChapters && (
        <ChapterDialog
          suggestions={chapterSuggestions}
          defaultColor={chapterColorOptions[snapshot.chapters.length % chapterColorOptions.length]}
          chapter={editedChapter}
          onClose={closeChapters}
          onSave={saveChapter}
          onDelete={editedChapter ? () => deleteChapter(editedChapter.id) : undefined}
        />
      )}

      <dialog
        className="modal chapter-dialog important-days-dialog"
        ref={importantDialogRef}
        aria-labelledby="important-title"
        onCancel={(event) => {
          event.preventDefault()
          closeImportantDays()
        }}
        onClick={(event) => {
          if (event.target !== event.currentTarget) return
          const bounds = event.currentTarget.getBoundingClientRect()
          if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) closeImportantDays()
        }}
      >
        {showImportantDays && (
          <>
            <Button className="modal-close" aria-label="关闭重要日子" onClick={closeImportantDays} disabled={savingImportantDay}>
              <CloseOutlined aria-hidden="true" />
            </Button>
            <h2 id="important-title">记下一件重要的事</h2>
            <ImportantDaySuggestions suggestions={importantSuggestions} selectedTitle={importantDraft.title} onPick={adoptImportantDay} />
            <form
              className="important-day-form"
              onSubmit={(event) => {
                event.preventDefault()
                void createImportantDay()
              }}
            >
              <label className="important-field">
                <span>事件名称</span>
                <input ref={importantTitleRef} required placeholder="例如：第一次独自旅行" value={importantDraft.title} onChange={(event) => setImportantDraft({ ...importantDraft, title: event.target.value })} />
              </label>
              <label className="important-field">
                <span>事件日期</span>
                <input ref={importantDateRef} required type="date" value={importantDraft.date} onChange={(event) => setImportantDraft({ ...importantDraft, date: event.target.value })} />
              </label>
              <div className="type-picker" role="group" aria-label="记录类型">
                {([['once', '只发生一次'], ['annual', '每年记得'], ['elapsed', '计算经过']] as [ImportantDayType, string][]).map(([type, label]) => (
                  <Button key={type} aria-pressed={importantDraft.type === type} className={importantDraft.type === type ? 'active' : ''} onClick={() => setImportantDraft({ ...importantDraft, type })}>{label}</Button>
                ))}
              </div>
              <div className="reminder-picker" role="group" aria-label="提醒">
                <span aria-hidden="true">提醒</span>
                {[30, 7, 3, 1, 0].map((offset) => (
                  <label key={offset}>
                    <input
                      type="checkbox"
                      checked={importantDraft.reminderOffsets.includes(offset)}
                      onChange={(event) => setImportantDraft({
                        ...importantDraft,
                        reminderOffsets: event.target.checked
                          ? [...importantDraft.reminderOffsets, offset].sort((a, b) => b - a)
                          : importantDraft.reminderOffsets.filter((value) => value !== offset),
                      })}
                    />
                    {offset === 0 ? '当天' : `${offset} 天前`}
                  </label>
                ))}
              </div>
              {importantSaveError && <p className="chapter-form-error" role="alert">{importantSaveError}</p>}
              <div className="modal-actions">
                <Button className="ghost-button" onClick={closeImportantDays} disabled={savingImportantDay}>取消</Button>
                <Button className="primary-button" type="submit" disabled={savingImportantDay || !importantDraft.title.trim() || !importantDraft.date}>{savingImportantDay ? '正在保存…' : '保存日子'}</Button>
              </div>
            </form>
            {snapshot.importantDays.length > 0 && (
              <div className="important-list">
                {snapshot.importantDays.map((item) => (
                  <div key={item.id}>
                    <span>{item.title}<small>{item.date}</small></span>
                    <Button aria-label={`删除 ${item.title}`} disabled={savingImportantDay} onClick={() => removeImportantDay(item.id)}><CloseOutlined aria-hidden="true" /></Button>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </dialog>

      {notice && <div className="toast" role="status"><CheckOutlined /> {notice}</div>}
    </main>
  )
}

export default App
