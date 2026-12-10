"""Local development settings for SprintForge."""

import os

from .base import *  # noqa: F403

DEBUG = True
SECRET_KEY = os.getenv(
    "DJANGO_SECRET_KEY",
    "dev-only-insecure-secret-key-change-in-env",
)
ALLOWED_HOSTS = ["localhost", "127.0.0.1", "api", "gateway"]
