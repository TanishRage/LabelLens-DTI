import assert from "node:assert/strict";
import test from "node:test";
import { summarizeServerError } from "./server-error-diagnostics.ts";

test("summarizes server error metadata without logging credentials or emails", () => {
  const error = Object.assign(
    new Error("Request failed for user@example.com with API key AIza12345678901234567890123456789012345678 and token eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.signature"),
    { code: "PGRST202", status: 500 },
  );

  const summary = summarizeServerError(error);
  const serialized = JSON.stringify(summary);

  assert.equal(summary.code, "PGRST202");
  assert.equal(summary.status, 500);
  assert.doesNotMatch(serialized, /user@example\.com|AIza123|eyJhbGci/);
  assert.match(serialized, /\[redacted email\]|\[redacted key\]|\[redacted token\]/);
});
