// Package labels parses the comma-separated label list on a ticket.
package labels

import "strings"

// Parse splits a label list such as "bug,ui,urgent" into its labels.
// An empty list has no labels.
func Parse(list string) []string {
	if list == "" {
		return nil
	}
	return strings.Split(list, ",")
}
