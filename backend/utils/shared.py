from functools import lru_cache, wraps
from threading import Lock


def shared(factory):
    """Create an object on first use and share it, even if several requests ask at the same time.

    lru_cache alone runs the factory once per waiting thread. That loads extra copies of a model,
    and Chroma fails when clients for one directory are created concurrently.
    """
    cached = lru_cache(maxsize=1)(factory)
    lock = Lock()

    @wraps(factory)
    def get():
        with lock:
            return cached()

    get.cache_clear = cached.cache_clear
    return get
