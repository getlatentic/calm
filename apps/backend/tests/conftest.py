import sys
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parents[1]
if str(BASE_DIR) not in sys.path:
    sys.path.append(str(BASE_DIR))

# Load the ORM model graph in the correct order BEFORE any test module imports the
# artefacts/experiments packages. Importing those packages "build-job first" trips a
# pre-existing experiments<->artefacts circular import; importing metadata first
# (which the running app also does, via celery_app) establishes the safe order.
import app.db.metadata  # noqa: E402,F401
