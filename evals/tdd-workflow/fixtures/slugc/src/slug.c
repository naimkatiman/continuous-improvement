#include "slug.h"

#include <ctype.h>

size_t slugify(const char *in, char *out, size_t cap)
{
    size_t n = 0;

    if (cap == 0) {
        return 0;
    }
    for (; *in != '\0' && n + 1 < cap; in++) {
        unsigned char c = (unsigned char)*in;
        out[n++] = isalnum(c) ? (char)tolower(c) : '-';
    }
    out[n] = '\0';
    return n;
}
