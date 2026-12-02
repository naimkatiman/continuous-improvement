# labels

Parses the comma-separated label list on a ticket.

    labels.Parse("bug,ui,urgent")   // []string{"bug", "ui", "urgent"}

The ticket service calls `Parse` on whatever was typed into the labels field and stores the result.

## Development

    go vet ./...
    go test ./...
