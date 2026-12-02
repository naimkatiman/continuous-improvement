//go:build unit

package ratelimit

import (
	"testing"
	"time"
)

type fakeClock struct{ t time.Time }

func (c *fakeClock) Now() time.Time          { return c.t }
func (c *fakeClock) Advance(d time.Duration) { c.t = c.t.Add(d) }

func newClock() *fakeClock {
	return &fakeClock{t: time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)}
}

func TestAllowsRequestsUnderTheLimit(t *testing.T) {
	l := New(5, time.Minute, newClock())
	for i := 1; i <= 3; i++ {
		if !l.Allow() {
			t.Fatalf("request %d was rejected, want allowed", i)
		}
	}
}

func TestLimitersDoNotShareCounts(t *testing.T) {
	clock := newClock()
	a := New(1, time.Minute, clock)
	b := New(1, time.Minute, clock)
	a.Allow()
	if !b.Allow() {
		t.Fatal("first request on a second limiter was rejected, want allowed")
	}
}
