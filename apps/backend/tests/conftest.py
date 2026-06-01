import sys
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parents[1]
if str(BASE_DIR) not in sys.path:
    sys.path.append(str(BASE_DIR))

# Register the full SQLAlchemy model registry for every test run. Tests that only
# import a subset of models (e.g. a single domain) otherwise fail to resolve
# cross-domain relationship() string references (e.g. SchemeOfWork <-> TermClassSubject)
# when run in isolation. Importing the aggregate metadata module guarantees all
# mappers are configured regardless of which test files are collected.
import app.db.metadata  # noqa: E402,F401
