from accountable.crm import stages

EXPECTED = [
    ("intro_call", "Intro Call", 5, True),
    ("follow_up_intro_call", "Follow-up Intro Call", 10, True),
    ("demo", "Demo", 20, True),
    ("pilot_planning_pricing", "Pilot Planning & Pricing", 40, True),
    ("pilot_results", "Pilot & Results", 60, True),
    ("procurement_contracting", "Procurement & Contracting", 85, True),
    ("won", "Won", 100, False),
    ("lost", "Lost", 0, False),
]


def test_eight_stages_in_order_with_the_specs_probabilities():
    assert [(s["key"], s["name"], s["probability"], s["open"]) for s in stages.STAGES] == EXPECTED


def test_six_open_stages():
    assert stages.OPEN_STAGES == [key for key, _, _, is_open in EXPECTED if is_open]
    assert len(stages.OPEN_STAGES) == 6
    assert not stages.is_open("won") and not stages.is_open("lost")


def test_helpers():
    assert stages.usual_probability("demo") == 20
    assert stages.stage_index("won") == 6
    assert stages.stage_name("pilot_results") == "Pilot & Results"


def test_stages_endpoint(client):
    response = client.get("/api/stages")
    assert response.status_code == 200
    assert [(s["key"], s["name"], s["probability"], s["open"]) for s in response.json()] == EXPECTED
