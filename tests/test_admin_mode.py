import os
import sys

from fastapi.testclient import TestClient

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from src.app import app, activities

client = TestClient(app)


def test_guest_cannot_register_students():
    response = client.post(
        "/activities/Chess Club/signup?email=student@example.com"
    )

    assert response.status_code == 403
    assert "teacher" in response.json()["detail"].lower()


def test_teacher_login_and_signup_work():
    login_response = client.post(
        "/auth/login",
        json={"username": "teacher", "password": "password"},
    )

    assert login_response.status_code == 200
    assert login_response.json()["authenticated"] is True
    assert login_response.cookies.get("teacher_session")

    test_email = "admin-test@mergington.edu"
    signup_response = client.post(
        f"/activities/Chess Club/signup?email={test_email}"
    )

    assert signup_response.status_code == 200
    assert test_email in activities["Chess Club"]["participants"]

    unregister_response = client.delete(
        f"/activities/Chess Club/unregister?email={test_email}"
    )

    assert unregister_response.status_code == 200
    assert test_email not in activities["Chess Club"]["participants"]


def test_auth_status_reports_login_state():
    client.post(
        "/auth/logout",
        json={},
    )

    unauth_response = client.get("/auth/status")
    assert unauth_response.status_code == 200
    assert unauth_response.json()["authenticated"] is False
