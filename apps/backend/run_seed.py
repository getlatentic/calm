
from app.db.session import SessionLocal
from app.domains.personalization.services.seeder import SyntheticDataSeeder

import logging
import sys

# Configure logging
logging.basicConfig(level=logging.INFO, stream=sys.stdout)

def main():
    db = SessionLocal()
    try:
        seeder = SyntheticDataSeeder(db)
        seeder.seed()
        print("Done.")
    finally:
        db.close()

if __name__ == "__main__":
    main()
