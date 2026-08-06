from app.models.customer import Customer
from app.models.enums import AccountStatus, RiskLevel


def test_login_success(client: TestClient):
    response = client.post(
        "/api/auth/login",
        data={"username": "admin@fraudnetzw.co.zw", "password": "ChangeMe123!"},
    )
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"


def test_login_invalid_email(client: TestClient):
    response = client.post(
        "/api/auth/login",
        data={"username": "nonexistent@example.com", "password": "wrong"},
    )
    assert response.status_code == 401


def test_login_wrong_password(client: TestClient):
    response = client.post(
        "/api/auth/login",
        data={"username": "admin@fraudnetzw.co.zw", "password": "WrongPass!"},
    )
    assert response.status_code == 401


def test_login_empty_fields(client: TestClient):
    response = client.post(
        "/api/auth/login",
        data={"username": "", "password": ""},
    )
    assert response.status_code == 422


def test_get_current_user(client: TestClient, auth_headers: dict):
    response = client.get("/api/auth/me", headers=auth_headers)
    assert response.status_code == 200
    data = response.json()
    assert data["email"] == "admin@fraudnetzw.co.zw"
    assert data["role"] == "administrator"


def test_get_current_user_unauthorized(client: TestClient):
    response = client.get("/api/auth/me")
    assert response.status_code == 401


def test_list_users_admin(client: TestClient, auth_headers: dict):
    response = client.get("/api/auth/users", headers=auth_headers)
    assert response.status_code == 200
    data = response.json()
    assert isinstance(data, list)
    assert len(data) >= 1


def test_list_users_analyst_forbidden(client: TestClient, analyst_headers: dict):
    response = client.get("/api/auth/users", headers=analyst_headers)
    assert response.status_code == 403


def test_register_duplicate_email(client: TestClient, auth_headers: dict):
    response = client.post(
        "/api/auth/register",
        json={
            "full_name": "Duplicate Admin",
            "email": "admin@fraudnetzw.co.zw",
            "password": "NewPass123!",
            "role": "fraud_analyst",
        },
        headers=auth_headers,
    )
    assert response.status_code == 400
    assert "already registered" in response.json()["detail"]


def test_update_user_status(client: TestClient, auth_headers: dict, analyst_headers: dict):
    me_response = client.get("/api/auth/me", headers=analyst_headers)
    analyst_id = me_response.json()["system_user_id"]
    response = client.patch(
        f"/api/auth/users/{analyst_id}/status",
        json={"account_status": "suspended"},
        headers=auth_headers,
    )
    assert response.status_code == 200
    assert response.json()["account_status"] == "suspended"


def test_admin_update_user(client: TestClient, auth_headers: dict, analyst_headers: dict):
    me_response = client.get("/api/auth/me", headers=analyst_headers)
    analyst_id = me_response.json()["system_user_id"]
    response = client.patch(
        f"/api/auth/users/{analyst_id}",
        json={"full_name": "Updated Name", "department": "Updated Dept"},
        headers=auth_headers,
    )
    assert response.status_code == 200
    assert response.json()["full_name"] == "Updated Name"
    assert response.json()["department"] == "Updated Dept"


def test_admin_delete_user(client: TestClient, auth_headers: dict, analyst_headers: dict):
    me_response = client.get("/api/auth/me", headers=analyst_headers)
    analyst_id = me_response.json()["system_user_id"]
    response = client.delete(f"/api/auth/users/{analyst_id}", headers=auth_headers)
    assert response.status_code == 204

    list_response = client.get("/api/auth/users", headers=auth_headers)
    users = list_response.json()
    assert not any(u["system_user_id"] == analyst_id for u in users)


def test_admin_cannot_delete_self(client: TestClient, auth_headers: dict):
    me_response = client.get("/api/auth/me", headers=auth_headers)
    admin_id = me_response.json()["system_user_id"]
    response = client.delete(f"/api/auth/users/{admin_id}", headers=auth_headers)
    assert response.status_code == 400
    assert "cannot delete your own account" in response.json()["detail"].lower()

