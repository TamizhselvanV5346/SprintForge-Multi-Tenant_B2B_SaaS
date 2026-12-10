"""Readiness and dependency health check endpoint."""

import logging
from datetime import UTC, datetime

import redis
from django.conf import settings
from django.db import DatabaseError, connection
from drf_spectacular.utils import extend_schema
from rest_framework import serializers, status
from rest_framework.permissions import AllowAny
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

logger = logging.getLogger(__name__)


class DependencyHealthSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=["ok", "unavailable"])
    detail = serializers.CharField(required=False)


class DependenciesSerializer(serializers.Serializer):
    database = DependencyHealthSerializer()
    redis = DependencyHealthSerializer()


class HealthResponseSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=["ok", "degraded"])
    service = serializers.CharField()
    version = serializers.CharField()
    timestamp = serializers.DateTimeField()
    dependencies = DependenciesSerializer()


def check_database_health() -> dict[str, str]:
    """Verify PostgreSQL connectivity via a lightweight cursor query."""
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
            cursor.fetchone()
        return {"status": "ok"}
    except DatabaseError as exc:
        logger.warning("Database health check failed: %s", exc)
        return {"status": "unavailable", "detail": "Database connection failed"}


def check_redis_health() -> dict[str, str]:
    """Verify Redis connectivity via PING."""
    try:
        client = redis.Redis.from_url(settings.REDIS_URL, socket_connect_timeout=1.5)
        client.ping()
        return {"status": "ok"}
    except Exception as exc:
        logger.warning("Redis health check failed: %s", exc)
        return {"status": "unavailable", "detail": "Redis connection failed"}


class HealthCheckView(APIView):
    """Return live readiness of the Django API and its backing dependencies."""

    permission_classes = [AllowAny]
    authentication_classes = []

    @extend_schema(
        summary="API readiness check",
        responses={200: HealthResponseSerializer, 503: HealthResponseSerializer},
        tags=["Health"],
    )
    def get(self, request: Request) -> Response:
        db_status = check_database_health()
        redis_status = check_redis_health()

        is_healthy = db_status["status"] == "ok" and redis_status["status"] == "ok"
        payload = {
            "status": "ok" if is_healthy else "degraded",
            "service": "sprintforge-api",
            "version": "0.1.0",
            "timestamp": datetime.now(UTC).isoformat(),
            "dependencies": {
                "database": db_status,
                "redis": redis_status,
            },
        }
        http_status = status.HTTP_200_OK if is_healthy else status.HTTP_503_SERVICE_UNAVAILABLE
        return Response(payload, status=http_status)
