"""Supabase mode's app: what `npm start` and Render start. It needs all three Supabase settings,
and stops at start naming any that's missing (decision 17)."""

from accountable.app import create_app, supabase_mode
from accountable.config import SupabaseSettings

app = create_app(supabase_mode(SupabaseSettings.from_environment()))
