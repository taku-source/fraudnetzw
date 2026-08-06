from datetime import date


def test_daily_report(client: TestClient, auth_headers: dict):
    response = client.get("/api/reports/daily", params={"report_date": date.today().isoformat()}, headers=auth_headers)
    assert response.status_code == 200
    data = response.json()
    assert data["report_type"] == "daily"
    assert "total_transactions" in data
    assert "avg_final_score" in data


def test_weekly_report(client: TestClient, auth_headers: dict):
    response = client.get("/api/reports/weekly", params={"week_start": date.today().isoformat()}, headers=auth_headers)
    assert response.status_code == 200
    data = response.json()
    assert data["report_type"] == "weekly"


def test_monthly_report(client: TestClient, auth_headers: dict):
    response = client.get("/api/reports/monthly", params={"month": date.today().isoformat()}, headers=auth_headers)
    assert response.status_code == 200
    data = response.json()
    assert data["report_type"] == "monthly"


def test_report_requires_auth(client: TestClient):
    response = client.get("/api/reports/daily", params={"report_date": date.today().isoformat()})
    assert response.status_code == 401
