"""Database configuration helpers."""

import os

from dotenv import load_dotenv

# Ensure .env is loaded before reading any config
load_dotenv()


def get_database_url() -> str:
    database_url = os.getenv("DATABASE_URL")
    if database_url:
        return database_url

    host = os.getenv("DB_HOST", "localhost")
    port = os.getenv("DB_PORT", "5432")
    name = os.getenv("DB_NAME", "plan_to_tutor")
    user = os.getenv("DB_USER", "plan_to_tutor")
    password = os.getenv("DB_PASSWORD", "plan_to_tutor")
    return f"postgresql+psycopg://{user}:{password}@{host}:{port}/{name}"
