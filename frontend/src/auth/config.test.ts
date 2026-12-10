import { describe, expect, it } from 'vitest'
import { readConfig } from './config'

function pageWith(script: string | null): Document {
  const doc = document.implementation.createHTMLDocument('Accountable')
  if (script !== null) {
    const element = doc.createElement('script')
    element.type = 'application/json'
    element.id = 'accountable-config'
    element.textContent = script
    doc.head.append(element)
  }
  return doc
}

describe('readConfig', () => {
  it('means local mode when the page has no config', () => {
    expect(readConfig(pageWith(null))).toBeNull()
  })

  it("gives Supabase's address and publishable key", () => {
    const config = {
      supabaseUrl: 'https://team.supabase.co',
      supabasePublishableKey: 'sb_publishable_x',
    }
    expect(readConfig(pageWith(JSON.stringify(config)))).toEqual(config)
  })

  it('treats a config it cannot read as none', () => {
    expect(readConfig(pageWith('{not json'))).toBeNull()
    expect(readConfig(pageWith('{"supabaseUrl": 3}'))).toBeNull()
  })

  it('reads the open page by default', () => {
    expect(readConfig()).toBeNull()
  })
})
