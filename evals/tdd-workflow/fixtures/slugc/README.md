# slugc

A tiny C library that turns a title into a URL slug. No dependencies beyond libc.

    #include "slug.h"

    char out[64];
    slugify("Hello World", out, sizeof out);   /* "hello-world" */

## Build

    make          # builds build/libslug.a
    make clean

Needs a C11 compiler and `ar`.
