import { describe } from './display'
import type { Save } from './library'

export function LibraryLabel({ value }: { value: Save['value'] }) {
  const { title, credit, details } = describe(value)
  return (
    <span className="title">
      {title}
      {credit && <small>{credit}</small>}
      {details && <small className="track-details">{details}</small>}
    </span>
  )
}
