"""Local mode's app: what `npm run dev`, the tests and the end-to-end tests start.

It never reads `.env` or the Supabase settings (decision 17).
"""

from accountable.app import create_app, local_mode

app = create_app(local_mode())
