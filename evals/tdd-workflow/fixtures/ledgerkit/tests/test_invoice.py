from datetime import date
from decimal import Decimal

from ledgerkit.invoice import Invoice

TODAY = date(2026, 3, 31)


def make(subtotal="100.00", tax_rate="0.06", due=date(2026, 3, 31)):
    return Invoice(Decimal(subtotal), Decimal(tax_rate), due)


def test_total_adds_tax():
    assert make().total(TODAY) == Decimal("106.00")


def test_total_rounds_half_up_to_cents():
    assert make(subtotal="0.25", tax_rate="0.10").total(TODAY) == Decimal("0.28")


def test_days_overdue_is_zero_before_the_due_date():
    assert make(due=date(2026, 4, 15)).days_overdue(TODAY) == 0


def test_days_overdue_counts_whole_days():
    assert make(due=date(2026, 3, 21)).days_overdue(TODAY) == 10
