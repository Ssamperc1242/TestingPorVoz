import os
import sys
from django.apps import AppConfig


class RemindersConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "reminders"

    def ready(self):
        is_management_cmd = len(sys.argv) > 1 and sys.argv[1] in ("migrate", "makemigrations", "collectstatic", "shell")
        if is_management_cmd:
            return
        if os.environ.get("RUN_MAIN") == "true" or not os.environ.get("RUN_MAIN"):
            try:
                from .scheduler import start_scheduler
                start_scheduler()
            except Exception as e:
                import logging
                logging.getLogger(__name__).warning(f"Could not start scheduler: {e}")
