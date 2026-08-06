import uuid


def test_list_alerts_empty(client: TestClient, auth_headers: dict):
    response = client.get("/api/alerts", headers=auth_headers)
    assert response.status_code == 200
    assert isinstance(response.json(), list)


def test_list_pending_alerts_empty(client: TestClient, auth_headers: dict):
    response = client.get("/api/alerts/pending", headers=auth_headers)
    assert response.status_code == 200
    assert isinstance(response.json(), list)


def test_create_alert_and_list(client: TestClient, auth_headers: dict):
    customer_payload = {
        "full_name": "Alert Customer",
        "phone_number": "+263771000010",
        "email": "alertcustomer@fraudnetzw.co.zw",
    }
    cust_response = client.post("/api/customers", json=customer_payload, headers=auth_headers)
    customer_id = cust_response.json()["user_id"]

    tx_payload = {
        "sender_id": str(customer_id),
        "receiver_id": str(customer_id),
        "amount": 100.0,
    }
    tx_response = client.post("/api/transactions", json=tx_payload, headers=auth_headers)
    assert tx_response.status_code == 201
    tx_id = tx_response.json()["transaction"]["transaction_id"]

    alert_payload = {
        "transaction_id": tx_id,
        "priority": "high",
    }
    response = client.post("/api/alerts", json=alert_payload, headers=auth_headers)
    assert response.status_code == 201
    alert_id = response.json()["alert_id"]

    list_response = client.get("/api/alerts", headers=auth_headers)
    assert list_response.status_code == 200
    data = list_response.json()
    assert any(a["alert_id"] == alert_id for a in data)


def test_get_alert_not_found(client: TestClient, auth_headers: dict):
    fake_id = str(uuid.uuid4())
    response = client.get(f"/api/alerts/{fake_id}", headers=auth_headers)
    assert response.status_code == 404


def test_update_alert_status(client: TestClient, auth_headers: dict):
    customer_payload = {
        "full_name": "Alert Update Customer",
        "phone_number": "+263771000011",
        "email": "alertupdate@fraudnetzw.co.zw",
    }
    cust_response = client.post("/api/customers", json=customer_payload, headers=auth_headers)
    customer_id = cust_response.json()["user_id"]

    tx_payload = {
        "sender_id": str(customer_id),
        "receiver_id": str(customer_id),
        "amount": 200.0,
    }
    tx_response = client.post("/api/transactions", json=tx_payload, headers=auth_headers)
    tx_id = tx_response.json()["transaction"]["transaction_id"]

    alert_response = client.post(
        "/api/alerts",
        json={"transaction_id": tx_id, "priority": "medium"},
        headers=auth_headers,
    )
    alert_id = alert_response.json()["alert_id"]

    patch_response = client.patch(
        f"/api/alerts/{alert_id}",
        json={"status": "investigating"},
        headers=auth_headers,
    )
    assert patch_response.status_code == 200
    assert patch_response.json()["status"] == "investigating"


def test_delete_alert_admin(client: TestClient, auth_headers: dict):
    customer_payload = {
        "full_name": "Alert Delete Customer",
        "phone_number": "+263771000012",
        "email": "alertdelete@fraudnetzw.co.zw",
    }
    cust_response = client.post("/api/customers", json=customer_payload, headers=auth_headers)
    customer_id = cust_response.json()["user_id"]

    tx_payload = {
        "sender_id": str(customer_id),
        "receiver_id": str(customer_id),
        "amount": 300.0,
    }
    tx_response = client.post("/api/transactions", json=tx_payload, headers=auth_headers)
    tx_id = tx_response.json()["transaction"]["transaction_id"]

    alert_response = client.post(
        "/api/alerts",
        json={"transaction_id": tx_id, "priority": "low"},
        headers=auth_headers,
    )
    alert_id = alert_response.json()["alert_id"]

    delete_response = client.delete(f"/api/alerts/{alert_id}", headers=auth_headers)
    assert delete_response.status_code == 204

    get_response = client.get(f"/api/alerts/{alert_id}", headers=auth_headers)
    assert get_response.status_code == 404
