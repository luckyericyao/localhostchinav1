import assert from "node:assert/strict";
import { test } from "node:test";
import { requestSmokeResource } from "./smoke-request.mjs";

const url = "https://localhostglobal.vercel.app/inquiry";
const reset = new TypeError("fetch failed", { cause: { code: "ECONNRESET" } });
const timeout = new DOMException("Timed out", "TimeoutError");

for (const [method, error] of [[undefined, reset], ["HEAD", timeout]]) {
  test(`a ${method ?? "GET"} retries a transient failure once with a fresh deadline`, async () => {
    const signals = [];
    const final = await requestSmokeResource(url, { method }, async (target, options) => {
      assert.equal(target, url);
      assert.equal(options.method, method);
      assert.equal(options.redirect, "manual");
      assert.equal(options.signal.aborted, false);
      signals.push(options.signal);
      if (signals.length === 1) throw error;
      return new Response(null, { status: 200 });
    });
    assert.equal(final.status, 200);
    assert.equal(signals.length, 2);
    assert.notEqual(signals[0], signals[1]);
  });
}

test("a second transient failure is returned without a third attempt", async () => {
  let attempts = 0;
  await assert.rejects(requestSmokeResource(url, {}, async () => {
    attempts += 1;
    throw reset;
  }), (error) => error === reset);
  assert.equal(attempts, 2);
});

test("writes, non-transient failures and HTTP responses are never retried", async () => {
  const tls = new TypeError("fetch failed", { cause: { code: "CERT_HAS_EXPIRED" } });
  const cases = [
    ["POST", reset],
    ["GET", tls],
    ["GET", new Response(null, { status: 503 })],
    ["HEAD", new Response(null, { status: 404 })],
    ["HEAD", new Response(null, { status: 308, headers: { location: "https://other.example/" } })]
  ];

  for (const [method, result] of cases) {
    let attempts = 0;
    const action = requestSmokeResource(url, { method }, async () => {
      attempts += 1;
      if (result instanceof Error) throw result;
      return result;
    });
    if (result instanceof Error) {
      await assert.rejects(action, (error) => error === result);
    } else {
      assert.equal(await action, result);
    }
    assert.equal(attempts, 1, method);
  }
});
