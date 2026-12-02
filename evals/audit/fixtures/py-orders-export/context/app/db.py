"""Request-scoped database connection."""
import sqlite3

from flask import current_app, g


def get_conn() -> sqlite3.Connection:
    """The connection of the current application context. Rows can be read by column name."""
    if "conn" not in g:
        g.conn = sqlite3.connect(current_app.config["DATABASE"])
        g.conn.row_factory = sqlite3.Row
    return g.conn


def close_conn(_exc=None):
    conn = g.pop("conn", None)
    if conn is not None:
        conn.close()


def init_app(app):
    """Called once from the application factory."""
    app.teardown_appcontext(close_conn)
