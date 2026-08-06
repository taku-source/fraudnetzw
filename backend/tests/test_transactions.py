import io
import uuid
from datetime import datetime, timedelta


def test_create_transaction(client: TestClient, auth_headers: dict):
    customer_payload = {
        "full_name": "Tx Customer",
        "phone_number": "+263771000001",
        "email": "txcustomer@fraudnetzw.co.zw",
    }
    cust_response = client.post("/api/customers", json=customer_payload, headers=auth_headers)
    assert cust_response.status_code == 201
    customer_id = cust_response.json()["user_id"]

    payload = {
        "sender_id": str(customer_id),
        "receiver_id": str(customer_id),
        "amount": 100.0,
        "currency": "USD",
        "ip_address": "10.0.0.1",
        "location": "Harare, ZW",
    }
    response = client.post("/api/transactions", json=payload, headers=auth_headers)
    assert response.status_code == 201
    data = response.json()
    assert "transaction" in data
    assert data["transaction"]["amount"] == 100.0
    assert data["transaction"]["status"] in ("approved", "under_review", "blocked")


def test_list_transactions(client: TestClient, auth_headers: dict):
    response = client.get("/api/transactions", headers=auth_headers)
    assert response.status_code == 200
    assert isinstance(response.json(), list)


def test_get_transaction_not_found(client: TestClient, auth_headers: dict):
    fake_id = str(uuid.uuid4())
    response = client.get(f"/api/transactions/{fake_id}", headers=auth_headers)
    assert response.status_code == 404


def test_transaction_negative_amount(client: TestClient, auth_headers: dict):
    customer_payload = {
        "full_name": "Neg Customer",
        "phone_number": "+263771000002",
        "email": "neg@fraudnetzw.co.zw",
    }
    cust_response = client.post("/api/customers", json=customer_payload, headers=auth_headers)
    customer_id = cust_response.json()["user_id"]

    payload = {
        "sender_id": str(customer_id),
        "receiver_id": str(customer_id),
        "amount": -50.0,
    }
    response = client.post("/api/transactions", json=payload, headers=auth_headers)
    assert response.status_code == 422


def test_transaction_zero_amount(client: TestClient, auth_headers: dict):
    customer_payload = {
        "full_name": "Zero Customer",
        "phone_number": "+263771000003",
        "email": "zero@fraudnetzw.co.zw",
    }
    cust_response = client.post("/api/customers", json=customer_payload, headers=auth_headers)
    customer_id = cust_response.json()["user_id"]

    payload = {
        "sender_id": str(customer_id),
        "receiver_id": str(customer_id),
        "amount": 0.0,
    }
    response = client.post("/api/transactions", json=payload, headers=auth_headers)
    assert response.status_code == 422


def test_csv_import_empty_file(client: TestClient, auth_headers: dict):
    response = client.post(
        "/api/transactions/import-csv",
        files={"file": ("empty.csv", io.BytesIO(b""), "text/csv")},
        headers=auth_headers,
    )
    assert response.status_code in (400, 422)


def test_csv_import_wrong_type(client: TestClient, auth_headers: dict):
    response = client.post(
        "/api/transactions/import-csv",
        files={"file": ("bad.txt", b"hello", "text/plain")},
        headers=auth_headers,
    )
    assert response.status_code == 400


def test_csv_import_missing_columns(client: TestClient, auth_headers: dict):
    csv_content = "name,age\nJohn,30\n"
    response = client.post(
        "/api/transactions/import-csv",
        files={"file": ("bad.csv", io.BytesIO(csv_content.encode("utf-8")), "text/csv")},
        headers=auth_headers,
    )
    assert response.status_code == 400
    assert "missing required columns" in response.json()["detail"].lower()


def test_export_transactions_csv(client: TestClient, auth_headers: dict):
    response = client.get("/api/transactions/export", headers=auth_headers)
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/csv")


def test_list_transactions_filter_by_date(client: TestClient, auth_headers: dict):
    customer_payload = {
        "full_name": "DateFilter Customer",
        "phone_number": "+263771000004",
        "email": "datefilter@fraudnetzw.co.zw",
    }
    cust_response = client.post("/api/customers", json=customer_payload, headers=auth_headers)
    customer_id = cust_response.json()["user_id"]

    payload = {
        "sender_id": str(customer_id),
        "receiver_id": str(customer_id),
        "amount": 100.0,
    }
    client.post("/api/transactions", json=payload, headers=auth_headers)

    now = datetime.utcnow()
    date_from = (now - timedelta(hours=1)).isoformat()
    date_to = (now + timedelta(hours=1)).isoformat()

    response = client.get(
        f"/api/transactions?date_from={date_from}&date_to={date_to}",
        headers=auth_headers,
    )
    assert response.status_code == 200
    data = response.json()
    assert isinstance(data, list)


def test_list_transactions_filter_by_risk_level(client: TestClient, auth_headers: dict):
    response = client.get("/api/transactions?risk_level=low", headers=auth_headers)
    assert response.status_code == 200
    assert isinstance(response.json(), list)


def test_duplicate_transaction_rejected(client: TestClient, auth_headers: dict):
    customer_payload = {
        "full_name": "Dup Customer",
        "phone_number": "+263771000005",
        "email": "dup@fraudnetzw.co.zw",
    }
    cust_response = client.post("/api/customers", json=customer_payload, headers=auth_headers)
    customer_id = cust_response.json()["user_id"]

    payload = {
        "sender_id": str(customer_id),
        "receiver_id": str(customer_id),
        "amount": 100.0,
    }
    first = client.post("/api/transactions", json=payload, headers=auth_headers)
    assert first.status_code == 201

    second = client.post("/api/transactions", json=payload, headers=auth_headers)
    assert second.status_code == 409
    assert "duplicate" in second.json()["detail"].lower()
