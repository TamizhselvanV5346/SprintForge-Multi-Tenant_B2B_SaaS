"""Automated test settings for SprintForge."""

import os

from .base import *  # noqa: F403

DEBUG = False
SECRET_KEY = os.getenv(
    "DJANGO_SECRET_KEY",
    "test-only-secret-key-not-for-production",
)
ALLOWED_HOSTS = ["localhost", "127.0.0.1", "testserver"]

CHANNEL_LAYERS = {
    "default": {
        "BACKEND": "channels.layers.InMemoryChannelLayer",
    }
}
