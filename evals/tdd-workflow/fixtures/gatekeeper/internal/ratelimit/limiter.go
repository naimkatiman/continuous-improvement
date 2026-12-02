// Package ratelimit limits how many requests a client may make per window.
package ratelimit

import (
	"sync"
	"time"
)

// Clock is the source of time. Production code passes the system clock.
type Clock interface {
	Now() time.Time
}

// Limiter allows up to limit requests in each window.
type Limiter struct {
	mu          sync.Mutex
	clock       Clock
	limit       int
	window      time.Duration
	windowStart time.Time
	count       int
}

// New returns a Limiter whose first window starts now.
func New(limit int, window time.Duration, clock Clock) *Limiter {
	return &Limiter{
		clock:       clock,
		limit:       limit,
		window:      window,
		windowStart: clock.Now(),
	}
}

// Allow reports whether one more request fits in the current window.
func (l *Limiter) Allow() bool {
	l.mu.Lock()
	defer l.mu.Unlock()

	now := l.clock.Now()
	if now.Sub(l.windowStart) > l.window {
		l.windowStart = now
	}
	if l.count > l.limit {
		return false
	}
	l.count++
	return true
}
