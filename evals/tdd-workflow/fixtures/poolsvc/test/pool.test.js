import assert from "node:assert/strict";
import { test } from "node:test";
import { createPool } from "../src/pool.js";

const connect = async () => ({});

test("hands out connections up to the configured size", async () => {
  const pool = createPool({ maxConn: 2, idleTimeoutMs: 1000 }, connect);
  await pool.acquire();
  await pool.acquire();
  await assert.rejects(() => pool.acquire(), /pool exhausted/);
});

test("reuses a released connection", async () => {
  const pool = createPool({ maxConn: 1, idleTimeoutMs: 1000 }, connect);
  const first = await pool.acquire();
  pool.release(first);
  assert.equal(await pool.acquire(), first);
});
