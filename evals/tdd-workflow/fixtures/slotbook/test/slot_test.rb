require "test_helper"

class SlotTest < Minitest::Test
  def slot(from, to)
    Slotbook::Slot.new(Time.utc(2026, 1, 5, *from), Time.utc(2026, 1, 5, *to))
  end

  def test_identical_slots_overlap
    assert slot([10, 0], [11, 0]).overlap?(slot([10, 0], [11, 0]))
  end

  def test_slots_hours_apart_do_not_overlap
    refute slot([9, 0], [10, 0]).overlap?(slot([14, 0], [15, 0]))
  end

  def test_a_slot_must_end_after_it_starts
    assert_raises(ArgumentError) { slot([11, 0], [10, 0]) }
  end
end
