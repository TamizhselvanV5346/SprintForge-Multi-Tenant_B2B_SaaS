"""Smoke tests for health checks, correlation IDs, and OpenAPI schema generation."""

from unittest.mock import patch

from django.test import Client


def test_health_endpoint_returns_ok_when_dependencies_are_healthy() -> None:
    client = Client()
    with (
        patch("common.health.check_database_health", return_value={"status": "ok"}),
        patch("common.health.check_redis_health", return_value={"status": "ok"}),
    ):
        response = client.get("/api/v1/health/", HTTP_X_CORRELATION_ID="req_test_123")

    assert response.status_code == 200
    assert response["X-Correlation-ID"] == "req_test_123"
    body = response.json()
    assert body["status"] == "ok"
    assert body["service"] == "sprintforge-api"
    assert body["dependencies"]["database"]["status"] == "ok"
    assert body["dependencies"]["redis"]["status"] == "ok"


def test_health_endpoint_returns_503_when_dependency_unavailable() -> None:
    client = Client()
    with (
        patch(
            "common.health.check_database_health",
            return_value={"status": "unavailable", "detail": "Database connection failed"},
        ),
        patch("common.health.check_redis_health", return_value={"status": "ok"}),
    ):
        response = client.get("/api/v1/health/")

    assert response.status_code == 503
    assert response["X-Correlation-ID"].startswith("req_")
    body = response.json()
    assert body["status"] == "degraded"
    assert body["dependencies"]["database"]["status"] == "unavailable"


def test_openapi_schema_endpoint_returns_valid_schema() -> None:
    client = Client()
    response = client.get("/api/v1/schema/", HTTP_ACCEPT="application/vnd.oai.openapi+json")

    assert response.status_code == 200
    schema = response.json()
    assert schema["info"]["title"] == "SprintForge API"
    assert "/api/v1/health/" in schema["paths"]
