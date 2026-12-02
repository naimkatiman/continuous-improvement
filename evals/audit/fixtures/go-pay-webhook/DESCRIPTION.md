# Payment provider webhook receiver

Stack: Go 1.22, standard library `net/http`, PostgreSQL. The change is in `change.diff`. The files under `context/` are unchanged files from the same repository.

This change adds the receiver for the payment provider's webhooks and the ledger code it needs. The goal is that every payment and refund the provider reports ends up in the ledger exactly once, whatever the provider's retries do, and that nothing reaches the ledger that the provider did not send. The provider's delivery rules are in `context/docs/provider-webhooks.md`, and the receiver is meant to follow them. The receiver also counts the events it receives by type. The next change in this stack wires it up in `cmd/server/main.go`: it builds one `Receiver` at start-up, registers it as the handler for `POST /webhooks/pay`, and shows `Counts()` on the debug page. Event ids are remembered in the table the shipping webhook already uses, through an existing store that satisfies `SeenStore`.
