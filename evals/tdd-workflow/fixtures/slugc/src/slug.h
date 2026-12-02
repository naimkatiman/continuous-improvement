#ifndef SLUG_H
#define SLUG_H

#include <stddef.h>

/* Writes a URL slug for `in` into `out`: at most `cap` bytes, always terminated.
 * Letters are lowercased, digits are kept, every other byte becomes '-'.
 * Returns the length written, not counting the terminator. */
size_t slugify(const char *in, char *out, size_t cap);

#endif
