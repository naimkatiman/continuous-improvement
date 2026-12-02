# clockwork

Small helpers shared by our Deno services.

| Module | What it does |
|---|---|
| `src/size.ts` | Formats byte counts: `formatSize(1536)` is `"1.5 KB"`. |
| `src/duration.ts` | Parses durations such as `1h30m` into minutes. In progress. |

Import a module by path:

    import { formatSize } from "./src/size.ts";
