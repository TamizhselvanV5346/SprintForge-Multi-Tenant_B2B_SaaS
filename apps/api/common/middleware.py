"""Cross-cutting HTTP middleware for SprintForge."""

import uuid
from collections.abc import Callable

from django.http import HttpRequest, HttpResponse

from .logging import set_correlation_id


class CorrelationIdMiddleware:
    """Propagate X-Correlation-ID across requests, logs, and responses."""

    header_name = "X-Correlation-ID"

    def __init__(self, get_response: Callable[[HttpRequest], HttpResponse]) -> None:
        self.get_response = get_response

    def __call__(self, request: HttpRequest) -> HttpResponse:
        correlation_id = request.headers.get(self.header_name) or f"req_{uuid.uuid4().hex[:16]}"
        request.correlation_id = correlation_id  # type: ignore[attr-defined]
        set_correlation_id(correlation_id)

        response = self.get_response(request)
        response[self.header_name] = correlation_id
        return response
