import { assertEquals } from "@std/assert";
import { formatSize } from "./size.ts";

Deno.test("formatSize keeps small values in bytes", () => {
  assertEquals(formatSize(512), "512 B");
});

Deno.test("formatSize moves to the next unit at 1024", () => {
  assertEquals(formatSize(1536), "1.5 KB");
});

Deno.test("formatSize stops at the largest unit", () => {
  assertEquals(formatSize(5 * 1024 ** 4), "5120 GB");
});
