from dataclasses import dataclass
from datetime import date
from decimal import ROUND_HALF_UP, Decimal

CENT = Decimal("0.01")


@dataclass(frozen=True)
class Invoice:
    subtotal: Decimal
    tax_rate: Decimal
    due: date

    def days_overdue(self, today: date) -> int:
        """Whole days past the due date, or 0 when the invoice is not yet due."""
        return max((today - self.due).days, 0)

    def total(self, today: date) -> Decimal:
        """Amount owed on `today`: the subtotal plus tax, rounded to cents."""
        amount = self.subtotal * (Decimal("1") + self.tax_rate)
        return amount.quantize(CENT, rounding=ROUND_HALF_UP)
