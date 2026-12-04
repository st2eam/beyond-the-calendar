import { ReloadOutlined } from '@ant-design/icons'
import { useId, useState } from 'react'
import type { ImportantDaySuggestion } from '../important-day-recommendations'
import { Button } from './beui/controls'

const visibleIdeaCount = 4

export function ImportantDaySuggestions({ suggestions, selectedTitle, onPick }: {
  suggestions: ImportantDaySuggestion[]
  selectedTitle: string
  onPick: (suggestion: ImportantDaySuggestion) => void
}) {
  const headingId = useId()
  const [cursor, setCursor] = useState(0)
  if (!suggestions.length) return null
  const ideas = Array.from({ length: Math.min(visibleIdeaCount, suggestions.length) }, (_, index) =>
    suggestions[(cursor + index) % suggestions.length],
  )

  return (
    <section className="important-suggestions" aria-labelledby={headingId}>
      <div className="important-suggestions-heading">
        <h3 id={headingId}>推荐记下的重要事情。</h3>
        <div className="important-suggestions-actions">
          <span className="important-suggestion-position">共 {suggestions.length} 条</span>
          {suggestions.length > visibleIdeaCount && (
            <Button className="important-suggestion-refresh" onClick={() => setCursor((current) => (current + visibleIdeaCount) % suggestions.length)}>
              <ReloadOutlined aria-hidden="true" /> 换一换
            </Button>
          )}
        </div>
      </div>
      <ul className="important-suggestion-list" aria-live="polite">
        {ideas.map((suggestion) => (
          <li key={suggestion.title}>
            <Button
              className="important-suggestion"
              aria-pressed={selectedTitle === suggestion.title}
              onClick={() => onPick(suggestion)}
            >
              <span>{suggestion.title}</span>
              {suggestion.date && <small>来自记录 · <time dateTime={suggestion.date}>{suggestion.date}</time></small>}
            </Button>
          </li>
        ))}
      </ul>
    </section>
  )
}
