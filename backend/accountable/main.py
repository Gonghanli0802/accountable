"""The FastAPI app. It wires each area in under /api."""

from contextlib import asynccontextmanager

from fastapi import FastAPI

from accountable.cli import load_sample
from accountable.config import database_path
from accountable.crm.routes import router as crm_router
from accountable.errors import install_handlers
from accountable.upgrade import upgrade


def prepare_database() -> None:
    """A new database file is created, upgraded and filled with the sample data.

    An existing file is only upgraded, so a database emptied by `npm run clear` stays empty.
    """
    is_new = not database_path().exists()
    upgrade()
    if is_new:
        load_sample()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    prepare_database()
    yield


app = FastAPI(title="Accountable", lifespan=lifespan)
install_handlers(app)
app.include_router(crm_router, prefix="/api")
