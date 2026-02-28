from __future__ import annotations

import os

import redis
import redis.asyncio as redis_async


def get_redis_url() -> str:
    return os.getenv("REDIS_URL", "redis://localhost:6379/0")


def get_redis_client() -> redis.Redis:
    return redis.Redis.from_url(get_redis_url(), decode_responses=True)


def get_async_redis_client() -> redis_async.Redis:
    return redis_async.from_url(get_redis_url(), decode_responses=True)
