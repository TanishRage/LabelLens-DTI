import assert from "node:assert/strict";
import test from "node:test";
import { getSafeNextPath } from "./safe-redirect.ts";

const origin = "https://labellens.example";

test("allows same-origin paths and preserves query and hash", () => {
  assert.equal(getSafeNextPath("/dashboard?tab=history#recent", origin), "/dashboard?tab=history#recent");
});

test("falls back for external and protocol-relative destinations", () => {
  assert.equal(getSafeNextPath("https://attacker.example", origin), "/dashboard");
  assert.equal(getSafeNextPath("//attacker.example/path", origin), "/dashboard");
});

test("falls back for backslash-prefixed redirect destinations", () => {
  assert.equal(getSafeNextPath("/\\attacker.example", origin), "/dashboard");
});
