import { dayDifference, isoDate, parseDate, type LifeSnapshot } from './storage'

export type ChapterSuggestion = {
  id: string
  title: string
  start: string
  end: string
  evidence: string
  fromRecords: boolean
  startEstimated?: boolean
  endEstimated?: boolean
}

type ChapterSources = Pick<LifeSnapshot, 'birthDate' | 'chapters' | 'importantDays' | 'records'>

const schoolStages = [
  { title: '小学', offset: 0, years: 6 },
  { title: '初中', offset: 6, years: 3 },
  { title: '高中', offset: 9, years: 3 },
] as const

function normalize(text: string) {
  return text.normalize('NFKC').trim().toLowerCase()
}

function isCalendarDate(date: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && isoDate(parseDate(date)) === date
}

function birthdayAt(birthDate: string, age: number) {
  const birth = parseDate(birthDate)
  const year = birth.getFullYear() + age
  const month = birth.getMonth()
  const lastDay = new Date(year, month + 1, 0).getDate()
  return isoDate(new Date(year, month, Math.min(birth.getDate(), lastDay)))
}

function schoolSuggestions(birthDate: string, importantDays: LifeSnapshot['importantDays'], today: string) {
  const entryYear = Number(birthDate.slice(0, 4)) + 7
  const milestones = importantDays.filter(({ date }) => isCalendarDate(date) && date >= birthDate && date <= today)

  return schoolStages.flatMap(({ title, offset, years }): ChapterSuggestion[] => {
    const estimatedStart = `${entryYear + offset}-09-01`
    const estimatedEnd = `${entryYear + offset + years}-06-30`
    const entry = new RegExp(`${title}(?:入学|开学|报到)|(?:入读|升入|进入|上)${title}`)
    const graduation = new RegExp(`${title}(?:毕业|结业)`)
    const nearestEvent = (pattern: RegExp, estimate: string) => milestones
      .filter((item) => pattern.test(normalize(item.title)))
      .sort((a, b) => {
        const anchor = parseDate(estimate)
        const distanceA = Math.abs(dayDifference(anchor, parseDate(a.date)))
        const distanceB = Math.abs(dayDifference(anchor, parseDate(b.date)))
        return distanceA - distanceB || a.date.localeCompare(b.date) || a.title.localeCompare(b.title, 'zh-CN')
      })[0]

    const startEvent = nearestEvent(entry, estimatedStart)
    const endEvent = nearestEvent(graduation, estimatedEnd)
    const start = startEvent?.date ?? estimatedStart
    const end = endEvent?.date ?? estimatedEnd
    if (start > today && !endEvent) return []

    const evidence = [
      ...(startEvent ? [`开始参考重要日子「${startEvent.title}」`] : []),
      ...(endEvent ? [`结束参考重要日子「${endEvent.title}」`] : []),
      ...(!startEvent || !endEvent ? ['按学龄估算'] : []),
    ].join(' · ')

    return [{ id: `school:${title}`, title, start, end, evidence, fromRecords: Boolean(startEvent || endEvent), startEstimated: !startEvent, endEstimated: !endEvent }]
  })
}

function recordSuggestions(records: LifeSnapshot['records'], birthDate: string, today: string) {
  const tags = new Map<string, { title: string; dates: Set<string> }>()
  for (const [date, record] of Object.entries(records).sort(([a], [b]) => a.localeCompare(b))) {
    if (!isCalendarDate(date) || date < birthDate || date > today) continue
    for (const tag of record.tags ?? []) {
      const key = normalize(tag)
      if (!key || key === '成年') continue
      const group = tags.get(key) ?? { title: tag.trim(), dates: new Set<string>() }
      group.dates.add(date)
      tags.set(key, group)
    }
  }

  const suggestions: ChapterSuggestion[] = []
  for (const [key, { title, dates }] of tags) {
    const sorted = [...dates]
    let startIndex = 0
    for (let index = 1; index <= sorted.length; index += 1) {
      if (index < sorted.length && dayDifference(parseDate(sorted[index - 1]), parseDate(sorted[index])) <= 90) continue
      const count = index - startIndex
      const start = sorted[startIndex]
      const end = sorted[index - 1]
      if (count >= 3 && dayDifference(parseDate(start), parseDate(end)) >= 7) {
        suggestions.push({
          id: `tag:${key}:${start}`, title, start, end, fromRecords: true,
          evidence: `按记录推算 · ${count} 天带有「${title}」标签`,
        })
      }
      startIndex = index
    }
  }
  return suggestions
}

export function recommendChapters({ birthDate, chapters, importantDays, records }: ChapterSources, today: string): ChapterSuggestion[] {
  if (!isCalendarDate(birthDate) || birthDate > today) return []

  const adultDate = birthdayAt(birthDate, 18)
  const suggestions = [
    ...recordSuggestions(records, birthDate, today),
    ...schoolSuggestions(birthDate, importantDays, today),
  ]
  if (adultDate <= today) {
    suggestions.push({
      id: 'adulthood', title: '成年', start: adultDate, end: adultDate,
      evidence: '按出生日期推算 · 满 18 周岁', fromRecords: false,
    })
  }

  return suggestions
    .filter(({ title, start, end }) => {
      const first = start <= end ? start : end
      const last = start <= end ? end : start
      return !chapters.some((chapter) => normalize(chapter.title) === normalize(title) &&
        chapter.start <= last && (!chapter.end || chapter.end >= first))
    })
    .sort((a, b) => Number(b.fromRecords) - Number(a.fromRecords) || b.start.localeCompare(a.start) || a.id.localeCompare(b.id))
}

export function formatChapterDate(date: string, monthOnly = false) {
  const [year, month, day] = date.split('-').map(Number)
  return monthOnly ? `${year} 年 ${month} 月` : `${year} 年 ${month} 月 ${day} 日`
}
