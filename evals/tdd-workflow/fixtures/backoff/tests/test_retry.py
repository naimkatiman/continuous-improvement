import pytest

from backoff.retry import retry


def failing(times):
    """A call that raises `times` times, then returns "ok"."""
    state = {"left": times}

    def call():
        if state["left"] > 0:
            state["left"] -= 1
            raise RuntimeError("not yet")
        return "ok"

    return call


def test_returns_the_result_once_the_call_succeeds():
    assert retry(failing(2), sleep=lambda seconds: None) == "ok"


def test_waits_three_seconds_between_attempts_by_default():
    waits = []
    retry(failing(2), sleep=waits.append)
    assert waits == [3, 3]


def test_raises_the_last_error_when_every_attempt_fails():
    with pytest.raises(RuntimeError):
        retry(failing(5), sleep=lambda seconds: None)


def test_attempts_below_one_is_rejected():
    with pytest.raises(ValueError):
        retry(failing(0), attempts=0)
