import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parse } from "yaml";
import { createPool } from "../src/pool.js";

// Guards the link between the shipped config file and the code that reads it.
test("the shipped config gives the pool a size of 20", () => {
  const text = readFileSync(new URL("../config/default.yaml", import.meta.url), "utf8");
  const pool = createPool(parse(text), async () => ({}));
  assert.equal(pool.size, 20);
});
