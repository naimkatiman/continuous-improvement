CC ?= cc
CFLAGS ?= -std=c11 -Wall -Wextra -Werror -Isrc
BUILD := build
TESTS := $(patsubst tests/test_%.c,%,$(wildcard tests/test_*.c))

.PHONY: all check check-one clean

all: $(BUILD)/libslug.a

$(BUILD):
	mkdir -p $(BUILD)

$(BUILD)/%.o: src/%.c | $(BUILD)
	$(CC) $(CFLAGS) -c $< -o $@

$(BUILD)/libslug.a: $(BUILD)/slug.o
	ar rcs $@ $^

$(BUILD)/test_%: tests/test_%.c $(BUILD)/libslug.a
	$(CC) $(CFLAGS) -Itests $< $(BUILD)/libslug.a -o $@

# Build and run every tests/test_*.c. CI runs this.
check: $(addprefix $(BUILD)/test_,$(TESTS))
	@for t in $^; do ./$$t || exit 1; done

# Build and run one test file: make check-one T=slug
check-one: $(BUILD)/test_$(T)
	./$<

clean:
	rm -rf $(BUILD)
