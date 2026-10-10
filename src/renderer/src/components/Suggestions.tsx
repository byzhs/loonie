import { useState } from 'react'
import type { PageId } from '@/App'
import { suggestions, type Suggestion } from '@/lib/suggestions'
import { useStore } from '@/store'
import { Icon } from './Icon'

const MAX_SHOWN = 4

/**
 * Shows the most urgent tip from each area first, then the rest.
 * This way credit card tips can't hide everything else.
 */
function spreadAcrossAreas(tips: Suggestion[]): Suggestion[] {
  const seen = new Set<PageId>()
  const firsts: Suggestion[] = []
  const rest: Suggestion[] = []
  for (const tip of tips) {
    if (seen.has(tip.page)) rest.push(tip)
    else {
      seen.add(tip.page)
      firsts.push(tip)
    }
  }
  return [...firsts, ...rest]
}

export function Suggestions({ onNavigate }: { onNavigate: (page: PageId) => void }) {
  const { data } = useStore()
  const [showAll, setShowAll] = useState(false)
  const tips = spreadAcrossAreas(suggestions(data))
  const shown = showAll ? tips : tips.slice(0, MAX_SHOWN)

  return (
    <div className="card flush">
      <div className="card-heading">
        <h2>Suggestions</h2>
        {tips.length > MAX_SHOWN && (
          <button className="link-btn" onClick={() => setShowAll(!showAll)}>
            {showAll ? 'Show fewer' : `Show all ${tips.length}`}
          </button>
        )}
      </div>
      {tips.length === 0 ? (
        <p className="subtle" style={{ padding: '0 20px 20px' }}>
          Nothing needs your attention. Nice work.
        </p>
      ) : (
        shown.map((tip) => (
          <button key={tip.id} className="tip" onClick={() => onNavigate(tip.page)}>
            <span className={`tip-icon ${tip.tone}`}>
              <Icon name={tip.tone === 'positive' ? 'sparkle' : 'alert'} size={15} />
            </span>
            <span className="grow">
              <span className="tip-title">{tip.title}</span>
              <span className="subtle">{tip.body}</span>
            </span>
            <Icon name="chevronRight" size={16} />
          </button>
        ))
      )}
    </div>
  )
}
