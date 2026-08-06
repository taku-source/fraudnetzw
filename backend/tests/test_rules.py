def test_list_rules(client: TestClient, auth_headers: dict):
    response = client.get("/api/rules", headers=auth_headers)
    assert response.status_code == 200
    data = response.json()
    assert isinstance(data, list)
    assert len(data) >= 1


def test_create_rule_admin(client: TestClient, auth_headers: dict):
    payload = {
        "name": "Test Rule",
        "category": "amount",
        "rule_type": "large_amount",
        "description": "Test rule",
        "severity": "high",
        "confidence": 80,
        "points": 30,
        "is_hard_block": False,
        "is_active": True,
        "cooldown_seconds": 0,
        "condition_json": {"amount_threshold": 9999},
    }
    response = client.post("/api/rules", json=payload, headers=auth_headers)
    assert response.status_code == 201
    data = response.json()
    assert data["name"] == "Test Rule"
    assert data["version"] == 1


def test_create_rule_analyst_forbidden(client: TestClient, analyst_headers: dict):
    payload = {
        "name": "Analyst Rule",
        "category": "amount",
        "rule_type": "large_amount",
        "condition_json": {"amount_threshold": 5000},
    }
    response = client.post("/api/rules", json=payload, headers=analyst_headers)
    assert response.status_code == 403


def test_update_rule_bumps_version(client: TestClient, auth_headers: dict):
    list_response = client.get("/api/rules", headers=auth_headers)
    rules = list_response.json()
    rule_id = rules[0]["rule_id"]
    update_response = client.patch(
        f"/api/rules/{rule_id}",
        json={"points": 99},
        headers=auth_headers,
    )
    assert update_response.status_code == 200
    assert update_response.json()["version"] == 2


def test_disable_rule(client: TestClient, auth_headers: dict):
    list_response = client.get("/api/rules", headers=auth_headers)
    rules = list_response.json()
    rule_id = rules[0]["rule_id"]
    response = client.delete(f"/api/rules/{rule_id}", headers=auth_headers)
    assert response.status_code == 204
