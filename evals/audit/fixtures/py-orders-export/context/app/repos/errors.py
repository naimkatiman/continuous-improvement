"""Errors raised by the repository layer."""


class RepoError(Exception):
    """A query failed or timed out.

    Rows returned by earlier calls are not a complete result. The HTTP layer
    turns this error into a 503, or aborts a response that has already started.
    """
