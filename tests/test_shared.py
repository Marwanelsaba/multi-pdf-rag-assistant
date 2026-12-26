from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from time import sleep

from backend.services import vectordb_service
from backend.utils.shared import shared


def run_together(function, workers=6):
    start = Barrier(workers)

    def call(_):
        start.wait()
        return function()

    with ThreadPoolExecutor(workers) as pool:
        return list(pool.map(call, range(workers)))


def test_shared_object_is_created_once():
    created = []

    @shared
    def factory():
        sleep(0.05)
        created.append(object())
        return created[-1]

    assert run_together(factory) == [created[0]] * 6 and len(created) == 1
    factory.cache_clear()
    assert factory() is created[1]


def test_first_requests_can_open_the_index_together(isolated):
    for _ in range(3):
        vectordb_service.get_chroma_client.cache_clear()
        assert run_together(lambda: vectordb_service.get_collection().count()) == [0] * 6
