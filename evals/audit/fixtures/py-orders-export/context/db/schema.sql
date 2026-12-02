-- Orders. Timestamps are UTC text in the form "YYYY-MM-DDTHH:MM:SS".
-- created_at is when the customer placed the order. Orders that arrive through the
-- marketplace sync are inserted later, with the time they were placed.
CREATE TABLE orders (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    account_id     INTEGER NOT NULL,
    created_at     TEXT    NOT NULL,
    status         TEXT    NOT NULL CHECK (status IN ('pending', 'paid', 'refunded', 'cancelled')),
    amount_cents   INTEGER NOT NULL CHECK (amount_cents >= 0),
    customer_email TEXT    NOT NULL,
    note           TEXT
);

CREATE INDEX orders_account_created ON orders (account_id, created_at);
