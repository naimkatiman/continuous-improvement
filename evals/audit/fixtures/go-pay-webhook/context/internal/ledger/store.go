package ledger

import (
	"context"
	"errors"
)

// ErrPaymentNotFound is returned by Store.Payment for an unknown id.
var ErrPaymentNotFound = errors.New("ledger: payment not found")

// Payment is one captured payment. Amounts are in minor units (cents).
type Payment struct {
	ID       string
	Amount   int64 // the amount captured
	Refunded int64 // the total refunded so far
}

// Store is the ledger's persistence. Implementations are safe for concurrent use.
type Store interface {
	// InsertPayment records a captured payment.
	InsertPayment(ctx context.Context, p Payment) error
	// Payment returns the payment, or ErrPaymentNotFound.
	Payment(ctx context.Context, id string) (Payment, error)
	// AddRefund adds amount to the payment's Refunded total. It does not compare
	// the new total with Amount: that is the caller's job.
	AddRefund(ctx context.Context, id string, amount int64) error
}
