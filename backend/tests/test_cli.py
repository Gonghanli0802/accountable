"""Seeding a new database, `seed`, `clear`, and data surviving a restart."""

from fastapi.testclient import TestClient
from sqlalchemy import func, select

from accountable import cli, db
from accountable.app import create_app, local_mode
from accountable.auth.people import people, save_person
from accountable.crm.tables import activities, contacts, deals, organizations
from conftest import NINA

TABLES = (organizations, contacts, deals, activities)


def counts():
    with db.transaction() as conn:
        return [conn.scalar(select(func.count()).select_from(t)) for t in TABLES]


def people_count() -> int:
    with db.transaction() as conn:
        return conn.scalar(select(func.count()).select_from(people)) or 0


def start_app():
    """Start local mode's app and stop it again, as `npm run dev` would. No request is needed."""
    with TestClient(create_app(local_mode()), base_url="http://localhost"):
        pass


def test_a_new_database_file_is_created_with_the_sample_data_when_the_app_starts(db_path):
    assert not db_path.exists()
    start_app()
    assert db_path.exists()
    assert counts() == [6, 15, 12, 30]


def test_a_database_file_with_none_of_accountables_tables_gets_the_sample_data(db_path):
    """Such as one left by a first start that stopped part way: Accountable has never used it."""
    db_path.parent.mkdir(parents=True, exist_ok=True)
    db_path.touch()
    start_app()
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


def test_seed_and_clear_empty_people_too(db_path):
    cli.seed()
    with db.transaction() as conn:
        save_person(conn, NINA)
    assert people_count() == 1
    cli.clear()
    assert people_count() == 0
    with db.transaction() as conn:
        save_person(conn, NINA)
    cli.seed()
    assert people_count() == 0


def test_seed_and_clear_only_change_the_local_file_whatever_database_url_says(
    db_path, tmp_path, monkeypatch
):
    elsewhere = tmp_path / "team.db"
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{elsewhere}")
    cli.main(["seed"])
    cli.main(["clear"])
    assert db_path.exists()
    assert not elsewhere.exists()


def test_data_written_through_one_engine_is_there_through_a_new_one(db_path):
    cli.seed()
    db.dispose_engine()  # as after a restart
    assert counts() == [6, 15, 12, 30]


def test_an_unknown_command_is_refused(db_path, capsys):
    assert cli.main(["drop"]) == 2
    assert "Usage" in capsys.readouterr().err
