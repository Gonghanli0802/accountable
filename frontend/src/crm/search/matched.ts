/** A name split around the first place the text appears in it, ignoring upper and lower case. */
export type Matched = { before: string; match: string; after: string }

export function matched(name: string, text: string): Matched {
  const term = text.trim().toLowerCase()
  if (term) {
    // Compared a slice at a time, so letters whose lowercase is longer can't shift the cut.
    for (let at = 0; at + term.length <= name.length; at += 1) {
      if (name.slice(at, at + term.length).toLowerCase() === term)
        return {
          before: name.slice(0, at),
          match: name.slice(at, at + term.length),
          after: name.slice(at + term.length),
        }
    }
  }
  return { before: name, match: '', after: '' }
}
