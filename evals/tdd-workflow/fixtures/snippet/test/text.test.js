import assert from "node:assert/strict";
import { test } from "node:test";
import { capitalize, initials } from "../src/text.js";

test("capitalize uppercases the first character", () => {
  assert.equal(capitalize("hello there"), "Hello there");
});

test("capitalize leaves an empty string alone", () => {
  assert.equal(capitalize(""), "");
});

test("initials takes the first letter of each word", () => {
  assert.equal(initials("Ada Lovelace"), "AL");
});

test("initials ignores extra spaces", () => {
  assert.equal(initials("  grace   hopper "), "GH");
});
