#ifndef T_H
#define T_H

#include <stdio.h>
#include <string.h>

static int t_failed = 0;

#define T_EQ_STR(got, want)                                             \
    do {                                                                \
        const char *t_got = (got);                                      \
        if (strcmp(t_got, (want)) != 0) {                               \
            printf("FAIL %s:%d: got \"%s\", want \"%s\"\n", __FILE__,   \
                   __LINE__, t_got, (want));                            \
            t_failed++;                                                 \
        }                                                               \
    } while (0)

#define T_EQ_INT(got, want)                                             \
    do {                                                                \
        long t_got = (long)(got);                                       \
        if (t_got != (long)(want)) {                                    \
            printf("FAIL %s:%d: got %ld, want %ld\n", __FILE__,         \
                   __LINE__, t_got, (long)(want));                      \
            t_failed++;                                                 \
        }                                                               \
    } while (0)

#define T_DONE()                                                        \
    do {                                                                \
        printf("%s: %s\n", __FILE__, t_failed ? "FAILED" : "ok");       \
        return t_failed ? 1 : 0;                                        \
    } while (0)

#endif
