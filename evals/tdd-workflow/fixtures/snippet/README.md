# snippet

Text helpers for the notifications service. No dependencies.

    import { capitalize, initials } from "snippet";

    capitalize("hello there");   // "Hello there"
    initials("Ada Lovelace");    // "AL"

| Function | What it does |
|---|---|
| `capitalize(text)` | Uppercases the first character. |
| `initials(name)` | First letter of each word, uppercased. |
