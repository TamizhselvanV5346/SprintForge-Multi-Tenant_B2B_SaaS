"""Consistent DRF error envelope formatter."""

from typing import Any

from rest_framework.response import Response
from rest_framework.views import exception_handler

from .logging import get_correlation_id


def sprintforge_exception_handler(exc: Exception, context: dict[str, Any]) -> Response | None:
    """Wrap DRF error responses in SprintForge's standard error envelope."""
    response = exception_handler(exc, context)
    if response is None:
        return None

    code = getattr(exc, "default_code", "err_request_failed")
    message = "Request validation or processing failed."
    details: dict[str, Any] | list[Any] | str | None = response.data

    if isinstance(response.data, dict) and "detail" in response.data:
        message = str(response.data["detail"])
        details = None

    response.data = {
        "error": {
            "code": str(code).upper(),
            "message": message,
            "details": details,
            "correlation_id": get_correlation_id(),
        }
    }
    return response
