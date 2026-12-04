// Adapted from the single-date grid and UTC date utilities in beUI Date Range Picker.
// https://beui.dev/components/motion/date-range-picker
import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { LeftOutlined, RightOutlined } from '@ant-design/icons'
import { Button } from './controls'

const dayLength = 86_400_000
const weekdays = ['一', '二', '三', '四', '五', '六', '日']
const minimumDate = '1000-01-01'
const dateLabel = new Intl.DateTimeFormat('zh-CN', {
  year: 'numeric', month: 'long', day: 'numeric', weekday: 'long', timeZone: 'UTC',
})

const parse = (date: string) => Date.parse(`${date}T00:00:00Z`)
const iso = (time: number) => new Date(time).toISOString().slice(0, 10)
const firstOfMonth = (date: string) => `${date.slice(0, 7)}-01`

function shiftMonth(date: string, offset: number) {
  const day = new Date(parse(date)).getUTCDate()
  const month = new Date(parse(firstOfMonth(date)))
  month.setUTCMonth(month.getUTCMonth() + offset)
  const end = new Date(month)
  end.setUTCMonth(end.getUTCMonth() + 1, 0)
  month.setUTCDate(Math.min(day, end.getUTCDate()))
  return iso(month.getTime())
}

export function isValidBirthDate(date: string, today: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    date >= minimumDate && date <= today && Number.isFinite(parse(date)) && iso(parse(date)) === date
}

export function BirthDatePicker({ value, today, onChange }: {
  value: string
  today: string
  onChange: (value: string) => void
}) {
  const id = useId()
  const gridRef = useRef<HTMLTableElement>(null)
  const moveFocus = useRef(false)
  const [activeDate, setActiveDate] = useState(() => isValidBirthDate(value, today) ? value : today)
  const month = firstOfMonth(activeDate)
  const [yearText, setYearText] = useState(() => month.slice(0, 4))
  const [yearError, setYearError] = useState(false)
  const year = Number(month.slice(0, 4))
  const monthNumber = Number(month.slice(5, 7))
  const todayYear = Number(today.slice(0, 4))
  const monthStart = parse(month)
  const firstWeekday = (new Date(monthStart).getUTCDay() + 6) % 7
  const daysInMonth = (parse(shiftMonth(month, 1)) - monthStart) / dayLength
  const weekCount = Math.ceil((firstWeekday + daysInMonth) / 7)
  const descriptionId = `${id}-selected`
  const yearHintId = `${id}-year-hint`

  function navigate(date: string, focus = false) {
    const next = date < minimumDate ? minimumDate : date > today ? today : date
    if (focus && next !== activeDate) moveFocus.current = true
    setActiveDate(next)
    setYearText(next.slice(0, 4))
    setYearError(false)
  }

  useLayoutEffect(() => {
    if (!moveFocus.current) return
    moveFocus.current = false
    gridRef.current?.querySelector<HTMLButtonElement>('button[tabindex="0"]')?.focus({ preventScroll: true })
  }, [activeDate])

  function handleDayKey(event: KeyboardEvent<HTMLButtonElement>, date: string) {
    if (event.altKey || event.ctrlKey || event.metaKey) return

    const time = parse(date)
    const weekday = (new Date(time).getUTCDay() + 6) % 7
    let next: string
    switch (event.key) {
      case 'ArrowLeft': next = iso(time - dayLength); break
      case 'ArrowRight': next = iso(time + dayLength); break
      case 'ArrowUp': next = iso(time - 7 * dayLength); break
      case 'ArrowDown': next = iso(time + 7 * dayLength); break
      case 'Home': next = iso(time - weekday * dayLength); break
      case 'End': next = iso(time + (6 - weekday) * dayLength); break
      case 'PageUp': next = shiftMonth(date, event.shiftKey ? -12 : -1); break
      case 'PageDown': next = shiftMonth(date, event.shiftKey ? 12 : 1); break
      default: return
    }

    event.preventDefault()
    navigate(next, true)
  }

  return (
    <div className="birth-picker" role="group" aria-label="出生日期" aria-describedby={descriptionId}>
      <div className="birth-picker-toolbar">
        <Button className="birth-picker-arrow" aria-label="上个月" disabled={month === minimumDate} onClick={() => navigate(shiftMonth(activeDate, -1))}>
          <LeftOutlined aria-hidden="true" />
        </Button>
        <label className="birth-picker-year">
          <input
            type="text"
            inputMode="numeric"
            aria-label="年份"
            aria-invalid={yearError || undefined}
            aria-describedby={yearError ? yearHintId : undefined}
            value={yearText}
            maxLength={4}
            onChange={(event) => {
              const text = event.target.value.replace(/[^0-9]/g, '')
              const nextYear = Number(text)
              setYearText(text)
              setYearError(text.length === 4 && (nextYear < 1000 || nextYear > todayYear))
              if (text.length === 4 && nextYear >= 1000 && nextYear <= todayYear) {
                navigate(shiftMonth(activeDate, (nextYear - year) * 12))
              }
            }}
            onBlur={() => {
              if (yearText.length < 4) setYearText(String(year))
            }}
          />
          <span aria-hidden="true">年</span>
        </label>
        <select
          className="birth-picker-month"
          aria-label="月份"
          value={monthNumber}
          onChange={(event) => navigate(shiftMonth(activeDate, Number(event.target.value) - monthNumber))}
        >
          {Array.from({ length: 12 }, (_, index) => index + 1).map((option) => (
            <option key={option} value={option} disabled={year === todayYear && option > Number(today.slice(5, 7))}>
              {option}月
            </option>
          ))}
        </select>
        <Button className="birth-picker-arrow" aria-label="下个月" disabled={month === firstOfMonth(today)} onClick={() => navigate(shiftMonth(activeDate, 1))}>
          <RightOutlined aria-hidden="true" />
        </Button>
      </div>
      {yearError && <span className="birth-picker-error" id={yearHintId}>请输入 1000 至 {todayYear} 之间的年份。</span>}

      <table className="birth-picker-grid" ref={gridRef} role="grid" aria-label={`${year}年${monthNumber}月`}>
        <thead>
          <tr>{weekdays.map((day) => <th key={day} scope="col" abbr={`星期${day}`}>{day}</th>)}</tr>
        </thead>
        <tbody>
          {Array.from({ length: weekCount }, (_, week) => (
            <tr key={week}>
              {weekdays.map((label, weekday) => {
                const day = 7 * week + weekday - firstWeekday + 1
                if (day < 1 || day > daysInMonth) return <td key={label} />
                const time = monthStart + (day - 1) * dayLength
                const date = iso(time)
                return (
                  <td key={label} aria-selected={date === value}>
                    <button
                      className="birth-picker-day"
                      type="button"
                      disabled={date > today}
                      aria-label={dateLabel.format(time)}
                      aria-current={date === today ? 'date' : undefined}
                      tabIndex={date === activeDate ? 0 : -1}
                      onKeyDown={(event) => handleDayKey(event, date)}
                      onClick={() => {
                        navigate(date)
                        onChange(date)
                      }}
                    >
                      {day}
                    </button>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="birth-picker-selection" id={descriptionId} aria-live="polite">
        {isValidBirthDate(value, today) ? <>已选 <time dateTime={value}>{dateLabel.format(parse(value))}</time></> : '选中日期后即可保存'}
      </div>
    </div>
  )
}
