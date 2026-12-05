/** The delete dialog's sentence and button, from the backend's preview. Zero counts are left out. */
import type { DeletePreview, RecordKind } from './types'

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`

function list(parts: string[]): string {
  if (parts.length <= 1) return parts.join('')
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`
}

/** An activity is named by its description, cut short if it's long. */
function shorten(text: string, limit = 60): string {
  const oneLine = text.replace(/\s+/g, ' ').trim()
  if (oneLine.length <= limit) return oneLine
  const cut = oneLine.slice(0, limit - 1)
  const lastSpace = cut.lastIndexOf(' ')
  return `${(lastSpace > 0 ? cut.slice(0, lastSpace) : cut).replace(/[\s,.;:]+$/, '')}…`
}

const BUTTON: Record<RecordKind, string> = {
  organization: 'Delete organization',
  contact: 'Delete contact',
  deal: 'Delete deal',
  activity: 'Delete activity',
}

export function deleteMessage(preview: DeletePreview): { sentence: string; button: string } {
  const sentences = [
    preview.kind === 'activity'
      ? `Delete the activity "${shorten(preview.name)}"?`
      : `Delete ${preview.name}?`,
  ]

  const deletes = [
    preview.deletes.deals > 0 ? plural(preview.deletes.deals, 'deal', 'deals') : null,
    preview.deletes.activities > 0
      ? plural(preview.deletes.activities, 'activity', 'activities')
      : null,
  ].filter((part): part is string => part !== null)
  if (deletes.length) sentences.push(`This also deletes ${list(deletes)}.`)

  if (preview.keeps.contacts > 0) {
    const n = preview.keeps.contacts
    sentences.push(`${plural(n, 'contact', 'contacts')} will be kept, with no organization.`)
  }
  if (preview.keeps.deals > 0) {
    const n = preview.keeps.deals
    sentences.push(`${plural(n, 'deal', 'deals')} will be kept, with no main contact.`)
  }
  return { sentence: sentences.join(' '), button: BUTTON[preview.kind] }
}
