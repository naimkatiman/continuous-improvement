module Slotbook
  # A booking from starts_at up to, but not including, ends_at.
  class Slot
    attr_reader :starts_at, :ends_at

    def initialize(starts_at, ends_at)
      raise ArgumentError, "a slot must end after it starts" unless ends_at > starts_at

      @starts_at = starts_at
      @ends_at = ends_at
    end

    # True when the two slots share any time.
    def overlap?(other)
      starts_at <= other.ends_at && other.starts_at <= ends_at
    end
  end
end
