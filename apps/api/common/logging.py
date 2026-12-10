"""Structured logging filters for correlation ID propagation and secret redaction."""

import logging
import re
from contextvars import ContextVar

_correlation_id_ctx: ContextVar[str] = ContextVar("correlation_id", default="-")

_SENSITIVE_PATTERN = re.compile(
    r"(password|token|secret|authorization|cookie|stripe-signature)\s*[:=]\s*([^\s,;]+)",
    re.IGNORECASE,
)


def set_correlation_id(correlation_id: str) -> None:
    """Bind correlation ID to the current async/thread context."""
    _correlation_id_ctx.set(correlation_id)


def get_correlation_id() -> str:
    """Return the active correlation ID for logging and error payloads."""
    return _correlation_id_ctx.get()


class CorrelationIdFilter(logging.Filter):
    """Inject active correlation_id into every log record."""

    def filter(self, record: logging.LogRecord) -> bool:
        record.correlation_id = get_correlation_id()
        return True


class SensitiveDataFilter(logging.Filter):
    """Mask sensitive key-value patterns before logs are emitted."""

    def filter(self, record: logging.LogRecord) -> bool:
        if isinstance(record.msg, str):
            record.msg = _SENSITIVE_PATTERN.sub(r"\1=[REDACTED]", record.msg)
        return True
