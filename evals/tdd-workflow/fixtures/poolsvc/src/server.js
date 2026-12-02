import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { parse } from "yaml";
import { createPool } from "./pool.js";

const config = parse(readFileSync(new URL("../config/default.yaml", import.meta.url), "utf8"));
const pool = createPool(config, async () => ({ openedAt: Date.now() }));

createServer(async (request, response) => {
  const connection = await pool.acquire();
  try {
    response.end(JSON.stringify({ poolSize: pool.size }));
  } finally {
    pool.release(connection);
  }
}).listen(config.port);
