def test_predict_endpoint(client: TestClient, auth_headers: dict):
    customer_payload = {
        "full_name": "Pred Customer",
        "phone_number": "+263771000004",
        "email": "pred@fraudnetzw.co.zw",
    }
    cust_response = client.post("/api/customers", json=customer_payload, headers=auth_headers)
    customer_id = cust_response.json()["user_id"]

    payload = {
        "sender_id": str(customer_id),
        "receiver_id": str(customer_id),
        "amount": 5000.0,
        "currency": "USD",
        "ip_address": "10.0.0.1",
        "location": "Harare, ZW",
    }
    response = client.post("/api/analysis/predict", json=payload, headers=auth_headers)
    assert response.status_code == 200
    data = response.json()
    assert "rule_score" in data
    assert "ml_score" in data
    assert "graph_score" in data
    assert "final_score" in data


def test_graph_summary(client: TestClient, auth_headers: dict):
    response = client.get("/api/analysis/graph", headers=auth_headers)
    assert response.status_code == 200
    data = response.json()
    assert "nodes" in data
    assert "edges" in data


def test_graph_stats(client: TestClient, auth_headers: dict):
    response = client.get("/api/analysis/graph/stats", headers=auth_headers)
    assert response.status_code == 200
    data = response.json()
    assert "nodes" in data
    assert "edges" in data


def test_health_check(client: TestClient):
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"
