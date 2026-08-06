import pytest

try:
    import sklearn  # noqa: F401
    SKLEARN_AVAILABLE = True
except Exception:
    SKLEARN_AVAILABLE = False


def test_ml_status(client: TestClient, auth_headers: dict):
    response = client.get("/api/ml/status", headers=auth_headers)
    assert response.status_code == 200
    data = response.json()
    assert "enabled" in data
    assert "model_path" in data
    assert "loaded" in data


def test_ml_train_requires_admin(client: TestClient, analyst_headers: dict):
    response = client.post(
        "/api/ml/train",
        json={"model_path": "/tmp/test_model.joblib"},
        headers=analyst_headers,
    )
    assert response.status_code == 403


def test_ml_evaluate_requires_admin(client: TestClient, analyst_headers: dict):
    response = client.get("/api/ml/evaluate", headers=analyst_headers)
    assert response.status_code == 403


@pytest.mark.skipif(not SKLEARN_AVAILABLE, reason="scikit-learn not installed")
def test_ml_train_no_transactions(client: TestClient, auth_headers: dict):
    response = client.post(
        "/api/ml/train",
        json={"model_path": "/tmp/test_model.joblib"},
        headers=auth_headers,
    )
    assert response.status_code == 400
    assert "No transactions" in response.json()["detail"]


@pytest.mark.skipif(not SKLEARN_AVAILABLE, reason="scikit-learn not installed")
def test_ml_evaluate_no_model_path(client: TestClient, auth_headers: dict):
    response = client.get("/api/ml/evaluate", headers=auth_headers)
    assert response.status_code == 400
    assert "No model path" in response.json()["detail"]
