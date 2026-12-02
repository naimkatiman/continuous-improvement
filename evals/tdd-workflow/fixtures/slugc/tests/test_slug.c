#include "slug.h"
#include "t.h"

static const char *slug(const char *in)
{
    static char buf[64];
    slugify(in, buf, sizeof buf);
    return buf;
}

int main(void)
{
    char small[6];

    T_EQ_STR(slug("Hello World"), "hello-world");
    T_EQ_STR(slug("abc123"), "abc123");
    T_EQ_STR(slug(""), "");

    /* Output is cut to fit and still terminated. */
    T_EQ_INT(slugify("Hello World", small, sizeof small), 5);
    T_EQ_STR(small, "hello");

    T_DONE();
}
