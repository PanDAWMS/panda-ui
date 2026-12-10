"""
Caching helpers on top of Django's cache, for results that are expensive to compute from the DB.

get_or_compute() and @cached make sure that a value is computed by only one caller at a time ("single flight"):
concurrent callers asking for the same key wait for the first one's result instead of sending the same heavy queries.

Note: the lock is only shared between processes if the cache backend is (Redis, Memcached, DB cache);
with Django's default local-memory cache it works within one process only.
"""

import functools
import logging
import time
from collections.abc import Callable
from typing import Any, TypeVar

from django.core.cache import cache

_logger = logging.getLogger(__name__)

T = TypeVar("T")

_MISSING = object()

DEFAULT_LOCK_TIMEOUT = 60 * 5
DEFAULT_LOCK_WAIT = 60
DEFAULT_POLL_INTERVAL = 0.5


def make_cache_key(*parts: Any) -> str:
    """Cache key from parts, e.g. make_cache_key("task_job_summary", 123, "drop") -> "task_job_summary:123:drop"."""
    return ":".join(str(part) for part in parts)


def get_or_compute(
    key: str,
    compute: Callable[[], T],
    timeout: int | Callable[[T], int] | None,
    lock_timeout: int = DEFAULT_LOCK_TIMEOUT,
    lock_wait: float = DEFAULT_LOCK_WAIT,
    poll_interval: float = DEFAULT_POLL_INTERVAL,
) -> T:
    """
    Cached value of a key, computed and stored if missing. Only one caller computes a key at a time.

    Args:
        key: cache key
        compute: function returning the value
        timeout: seconds to keep the value, None for the cache default; or a function of the value returning seconds
        lock_timeout: seconds after which a lock of a crashed computation expires
        lock_wait: max seconds to wait for another caller's computation before computing here anyway
        poll_interval: seconds between checks while waiting

    Returns:
        the value
    """
    value = cache.get(key, _MISSING)
    if value is not _MISSING:
        return value

    lock_key = f"{key}:lock"
    has_lock = cache.add(lock_key, 1, lock_timeout)
    if not has_lock:
        deadline = time.monotonic() + lock_wait
        while time.monotonic() < deadline:
            time.sleep(poll_interval)
            value = cache.get(key, _MISSING)
            if value is not _MISSING:
                return value
            if cache.add(lock_key, 1, lock_timeout):  # the other computation failed and released the lock
                has_lock = True
                break
        else:
            _logger.warning("Waited %ss for another computation of %s, computing it here", lock_wait, key)

    try:
        value = compute()
        cache.set(key, value, timeout(value) if callable(timeout) else timeout)
        return value
    finally:
        if has_lock:
            cache.delete(lock_key)


def cached(key: Callable[..., str] | str, timeout: int | Callable[[Any], int] | None, **options) -> Callable:
    """
    Decorator caching a function's result with get_or_compute().

    Args:
        key: cache key, or a function of the decorated function's arguments returning it
        timeout: as in get_or_compute()
        **options: lock_timeout, lock_wait, poll_interval as in get_or_compute()

    Example:
        @cached(key=lambda jeditaskid, mode: make_cache_key("task_job_summary", jeditaskid, mode), timeout=600)
        def get_summary(jeditaskid, mode): ...
    """

    def decorator(func: Callable[..., T]) -> Callable[..., T]:
        @functools.wraps(func)
        def wrapper(*args, **kwargs) -> T:
            cache_key = key(*args, **kwargs) if callable(key) else key
            return get_or_compute(cache_key, lambda: func(*args, **kwargs), timeout, **options)

        return wrapper

    return decorator


def invalidate(key: str) -> None:
    """Remove a cached value."""
    cache.delete(key)
