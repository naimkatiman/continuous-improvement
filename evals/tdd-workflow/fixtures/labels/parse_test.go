package labels

import (
	"reflect"
	"testing"
)

func TestParseSplitsOnCommas(t *testing.T) {
	got := Parse("bug,ui,urgent")
	want := []string{"bug", "ui", "urgent"}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("Parse(%q) = %q, want %q", "bug,ui,urgent", got, want)
	}
}

func TestParseKeepsASingleLabel(t *testing.T) {
	got := Parse("bug")
	want := []string{"bug"}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("Parse(%q) = %q, want %q", "bug", got, want)
	}
}

func TestParseOfAnEmptyListHasNoLabels(t *testing.T) {
	if got := Parse(""); len(got) != 0 {
		t.Fatalf("Parse(%q) = %q, want no labels", "", got)
	}
}
