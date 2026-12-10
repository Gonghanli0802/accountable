const WORD_BREAKS = /[\s._-]+/

/** The first letters of a shown name's first and last words, in capitals: "Mary Ann de la Cruz" gives "MC". */
export function initials(name: string): string {
  const words = name.split(WORD_BREAKS).filter(Boolean)
  if (words.length === 0) return ''
  const first = words[0][0]
  return (words.length === 1 ? first : first + words[words.length - 1][0]).toUpperCase()
}
