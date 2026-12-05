import test from "node:test";
import assert from "node:assert/strict";
import { resolveApiOrigin } from "../api-origin.mjs";

test("development defaults to the local FastAPI server", () => {
  assert.equal(resolveApiOrigin("", true), "http://127.0.0.1:8000");
});

test("production can run the built-in planner without a backend", () => {
  assert.equal(resolveApiOrigin("", false), null);
});

test("production accepts an HTTPS API base and normalizes trailing slashes", () => {
  assert.equal(resolveApiOrigin(" https://example.com/api/ ", false), "https://example.com/api");
});

test("production rejects insecure and malformed backend URLs", () => {
  for (const url of ["http://example.com", "invalid", "https://example.com/?token=x", "https://user:pass@example.com"]) {
    assert.equal(resolveApiOrigin(url, false), null);
  }
});
