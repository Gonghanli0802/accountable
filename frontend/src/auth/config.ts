/**
 * In Supabase mode the backend adds the Supabase settings to the page, as
 * `<script type="application/json" id="accountable-config">`. With none, the page is in local mode.
 */
export type SupabaseConfig = { supabaseUrl: string; supabasePublishableKey: string }

export function readConfig(doc: Document = document): SupabaseConfig | null {
  const text = doc.getElementById('accountable-config')?.textContent
  if (!text) return null
  try {
    const config = JSON.parse(text) as Partial<SupabaseConfig>
    if (typeof config.supabaseUrl === 'string' && typeof config.supabasePublishableKey === 'string')
      return {
        supabaseUrl: config.supabaseUrl,
        supabasePublishableKey: config.supabasePublishableKey,
      }
  } catch {
    // A page with a broken config can't sign in to Supabase: treat it as having none.
  }
  return null
}
