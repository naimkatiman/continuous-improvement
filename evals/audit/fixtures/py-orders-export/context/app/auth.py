"""Session authentication."""
from functools import wraps

from flask import abort, g, session


def login_required(view):
    """Reject anonymous requests. Sets g.account_id from the signed session cookie."""

    @wraps(view)
    def wrapper(*args, **kwargs):
        account_id = session.get("account_id")
        if account_id is None:
            abort(401)
        g.account_id = account_id
        return view(*args, **kwargs)

    return wrapper
