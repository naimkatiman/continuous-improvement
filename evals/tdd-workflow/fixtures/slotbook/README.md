# slotbook

Room bookings. A `Slot` runs from `starts_at` up to, but not including, `ends_at`. A new booking is refused when its slot overlaps one already in the room.

## Tests

    bin/t                      # every test
    bin/t test/slot_test.rb    # one file

There is no Rakefile. `bin/t` sets the load path and the time zone.
