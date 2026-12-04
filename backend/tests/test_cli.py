"""Seeding a new database, `seed`, `clear`, and data surviving a restart."""

from fastapi.testclient import TestClient
from sqlalchemy import func, select

from accountable import cli, db
from accountable.crm.tables import activities, contacts, deals, organizations

TABLES = (organizations, contacts, deals, activities)


def counts():
    with db.transaction() as conn:
        return [conn.scalar(select(func.count()).select_from(t)) for t in TABLES]


def start_app():
    from accountable.main import app

    with TestClient(app, base_url="http://localhost") as client:
        assert client.get("/api/stages").status_code == 200


def test_a_new_database_file_is_created_with_the_sample_data_when_the_app_starts(db_path):
    assert not db_path.exists()
    start_app()
    assert db_path.exists()
    assert counts() == [6, 15, 12, 30]


def test_seed_replaces_changed_data_with_the_sample_data(db_path):
    cli.seed()
    with db.transaction() as conn:
        conn.execute(activities.delete())
        conn.execute(deals.delete())
    assert counts()[2:] == [0, 0]
    assert cli.main(["seed"]) == 0
    assert counts() == [6, 15, 12, 30]


def test_clear_leaves_empty_tables_and_starting_again_leaves_them_empty(db_path):
    start_app()
    assert cli.main(["clear"]) == 0
    assert counts() == [0, 0, 0, 0]
    start_app()
    assert counts() == [0, 0, 0, 0]


def test_seed_then_clear_then_start_leaves_the_database_empty(db_path):
    cli.main(["seed"])
    cli.main(["clear"])
    start_app()
    assert counts() == [0, 0, 0, 0]


def test_data_written_through_one_engine_is_there_through_a_new_one(db_path):
    cli.seed()
    db.dispose_engine()  # as after a restart
    assert counts() == [6, 15, 12, 30]


def test_an_unknown_command_is_refused(db_path, capsys):
    assert cli.main(["drop"]) == 2
    assert "Usage" in capsys.readouterr().err
