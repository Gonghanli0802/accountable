"""Supabase mode's app: what `npm start` and Render start. It needs all three Supabase settings,
and stops at start naming any that's missing (decision 17), or when the project lets anyone sign up."""

from accountable.app import create_app, supabase_mode
from accountable.auth.sign_ups import require_sign_ups_off
from accountable.config import SupabaseSettings

settings = SupabaseSettings.from_environment()
require_sign_ups_off(settings)
app = create_app(supabase_mode(settings))
