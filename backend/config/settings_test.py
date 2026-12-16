import os

os.environ.setdefault("DJANGO_DEBUG", "1")
from config.settings import *  # noqa: E402,F401,F403

STORAGES = {**STORAGES, "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"}}  # noqa: F405
