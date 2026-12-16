import assert from "node:assert/strict";
import * as crypto from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";
import * as inquiryRetry from "../lib/inquiryRetry.ts";
import { sendInquiryEmail } from "../lib/inquiryEmail.ts";
import { normalizeMetricSessionId } from "../lib/metricSession.ts";
import { readInquiryFields } from "../lib/inquiryValidation.ts";
import { normalizeMetricPath, normalizeMetricSource } from "../lib/metricDimensions.ts";
import { replyDueAt, reviewOwner } from "../lib/inquiryOperations.ts";

const source = readFileSync(new URL("../app/actions/submitLocalhostInquiry.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
}).outputText;

function harness(send, contactEmail = "owner@example.test", publicEmail = contactEmail) {
  const exports = {};
  const events = [];
  const metrics = [];
  let clock = Date.now();
  const dependencies = {
    "node:crypto": crypto,
    "next/headers": { headers: async () => new Headers({ "x-real-ip": "192.0.2.1" }) },
    "@/lib/contact": {
      localhostContactEmail: publicEmail,
      localhostDeliveryEmail: contactEmail,
      localhostResponseWindow: "within two working days"
    },
    "@/lib/metrics": { persistLocalhostMetric: async (metric) => { metrics.push(metric); } },
    "@/lib/inquiryRetry": inquiryRetry,
    "@/lib/inquiryEmail": { sendInquiryEmail: send },
    "@/lib/metricSession": { normalizeMetricSessionId },
    "@/lib/metricDimensions": { normalizeMetricPath, normalizeMetricSource },
    "@/lib/inquiryValidation": { readInquiryFields },
    "@/lib/inquiryOperations": { replyDueAt, reviewOwner }
  };
  // Execute the real server action with isolated state and no network capability.
  vm.runInNewContext(compiled, {
    exports,
    require: (name) => {
      assert.ok(name in dependencies, `Unexpected dependency: ${name}`);
      return dependencies[name];
    },
    console: { info: (record) => events.push(JSON.parse(record)) },
    process: { env: {} },
    Date: class extends Date { static now() { return clock; } }
  });
  return {
    submit: exports.submitLocalhostInquiry, events, metrics,
    now: () => clock,
    advance: (milliseconds) => { clock += milliseconds; }
  };
}

const payload = {
  name: "Test Traveler", email: "traveler@example.test",
  intentType: "traveler", routeContext: "shanxi", shortNote: "Timber temples with moderate walking."
};
const accepted = { ok: true, providerMessageId: "test-provider-id" };

test("independent instances share the provider key and exact envelope after a lost response", async () => {
  const requests = [];
  const provider = new Map();
  const deliver = async (mail) => sendInquiryEmail(mail, {
    apiKey: "test-only", from: "from@example.test", to: "to@example.test"
  }, async (_url, options) => {
    const key = options.headers["Idempotency-Key"];
    requests.push({ key, body: options.body });
    if (!provider.has(key)) provider.set(key, { body: options.body, id: "receipt-" + provider.size });
    if (provider.get(key).body !== options.body) return new Response(null, { status: 409 });
    if (requests.length <= 2) throw new Error("Simulated lost provider response");
    return Response.json({ id: provider.get(key).id });
  });
  const a = harness(deliver);
  const b = harness(deliver);
  const c = harness(deliver);
  const retry = { nonce: crypto.randomUUID(), preparedAt: a.now() };
  const original = { ...payload, retry, sourcePage: "/china/shanxi", sourceLabel: "Footer",
    optionalDetails: { timing: "Spring", avoidances: "Long drives" } };
  const first = await a.submit(original);
  assert.equal(first.delivery, "mailto");
  b.advance(5000);
  c.advance(20000);
  const again = { ...original, email: " Traveler@Example.Test ", formElapsedMs: 6000,
    optionalDetails: { avoidances: "Long drives", timing: "Spring" } };
  const results = await Promise.all([b.submit(again), c.submit(again)]);
  assert.deepEqual(results.map((item) => item.delivery), ["email", "email"]);
  assert.equal(requests.length, 4);
  assert.equal(provider.size, 1);
  for (const request of requests) assert.deepEqual(request, requests[0]);
  assert.match(requests[0].key, /^private-route-review\/[a-f0-9]{64}$/);
  assert.equal(new Set([first, ...results].map((item) => item.inquiryId)).size, 1);
  assert.match(first.inquiryId, /^LH-\d{4}-\d{2}-\d{2}-[A-F0-9]{8}$/);
  const outputs = JSON.stringify([first, results, a.events, b.events, c.events, a.metrics, b.metrics, c.metrics, requests[0].body]);
  assert.equal(outputs.includes(retry.nonce), false);
  assert.equal(outputs.includes(requests[0].key.split("/")[1]), false);
  assert.equal((await b.submit(original)).delivery, "duplicate");
  assert.equal(requests.length, 4);
});

test("a reused nonce cannot attach other fields, routes or roles to a receipt", async () => {
  const mails = [];
  const h = harness(async (mail) => { mails.push(mail); return accepted; });
  const retry = { nonce: crypto.randomUUID(), preparedAt: h.now() };
  const changes = [{}, { shortNote: "A different day." }, { intentType: "host" },
    { routeContext: "huizhou" }, { optionalDetails: { timing: "Spring" } },
    { email: "other@example.test" }, { retry: { ...retry, nonce: crypto.randomUUID() } }];
  for (const change of changes) {
    assert.equal((await h.submit({ ...payload, retry, ...change })).delivery, "email");
  }
  assert.equal(new Set(mails.map((mail) => mail.idempotencyKey)).size, changes.length);
  assert.equal(new Set(mails.map((mail) => mail.inquiryId)).size, changes.length);
});

test("a slow browser clock still reproduces a late retry across midnight", async () => {
  const requests = [];
  const deliver = async (mail) => { requests.push(mail); return accepted; };
  const a = harness(deliver);
  const b = harness(deliver);
  const midnight = Date.UTC(2026, 11, 15);
  a.advance(midnight - 60000 - a.now());
  b.advance(midnight + 13 * 60000 - b.now());
  const retry = { nonce: crypto.randomUUID(), preparedAt: a.now() - 2 * 60000 };
  const first = await a.submit({ ...payload, retry });
  const second = await b.submit({ ...payload, retry });
  assert.match(first.inquiryId, /^LH-2026-12-14-/);
  assert.equal(first.inquiryId, second.inquiryId);
  assert.equal(requests[0].idempotencyKey, requests[1].idempotencyKey);
  assert.equal(requests[0].body, requests[1].body);
});

test("invalid, stale or implausible retry metadata leaves legacy delivery available", async () => {
  const nonce = crypto.randomUUID();
  for (const retry of [null, "bad", { nonce: "arbitrary", preparedAt: Date.now() },
    { nonce, preparedAt: Date.now() - 21 * 60000 }, { nonce, preparedAt: Date.now() + 3600000 },
    { nonce, preparedAt: NaN }, { nonce, preparedAt: "123" }]) {
    const mails = [];
    const h = harness(async (mail) => { mails.push(mail); return accepted; });
    const result = await h.submit({ ...payload, retry });
    assert.equal(result.delivery, "email");
    assert.equal(mails[0].idempotencyKey, undefined);
    assert.equal((await h.submit(payload)).inquiryId, result.inquiryId);
  }
});

test("route context is only used for traveler reviews", async () => {
  const mails = [];
  const h = harness(async (mail) => { mails.push(mail); return accepted; });
  for (const intentType of ["host", "partner"]) {
    const first = await h.submit({ ...payload, intentType });
    assert.equal(first.summary.routeContext, undefined);
    const repeat = await h.submit({ ...payload, intentType, routeContext: "shaolin" });
    assert.equal(repeat.delivery, "duplicate");
    assert.equal(repeat.inquiryId, first.inquiryId);
  }
  const traveler = await h.submit(payload);
  assert.equal(traveler.summary.routeContext, "shanxi");
  assert.equal(mails.length, 3);
  for (const mail of mails.slice(0, 2)) {
    assert.doesNotMatch(mail.body, /Route context:/);
    assert.doesNotMatch(mail.subject, /shanxi|shaolin/);
  }
  assert.match(mails[2].body, /Route context: shanxi/);
  assert.deepEqual(h.events.map((event) => event.routeContext), ["", "", "", "", "shanxi"]);
  assert.deepEqual(h.metrics.map((metric) => metric.intentType), ["host", "host", "partner", "partner", "traveler"]);
});

test("inquiry analytics retain only a known source path, not private URL parameters", async () => {
  let body;
  const h = harness(async (mail) => { body = mail.body; return accepted; });
  await h.submit({ ...payload, sourcePage: "/china/shanxi?principal=PRIVATE PRINCIPAL#PRIVATE NOTE",
    sourceLabel: "PRIVATE SOURCE", locale: "PRIVATE LOCALE", userAgent: "PRIVATE AGENT" });
  assert.equal(h.events[0].sourcePage, "/china/shanxi");
  assert.equal(h.metrics[0].path, "/china/shanxi");
  assert.equal(JSON.stringify([h.events, h.metrics]).includes("PRIVATE PRINCIPAL"), false);
  assert.equal(JSON.stringify([h.events, h.metrics]).includes("PRIVATE NOTE"), false);
  assert.match(body, /Source page: \/china\/shanxi/);
  assert.doesNotMatch(body, /PRIVATE PRINCIPAL|PRIVATE NOTE|PRIVATE SOURCE|PRIVATE LOCALE|PRIVATE AGENT/);
});

test("concurrent identical inquiries share one delivery and reference", async () => {
  let release;
  let announce;
  const entered = new Promise((resolve) => { announce = resolve; });
  let calls = 0;
  const h = harness(() => {
    calls += 1;
    announce();
    return new Promise((resolve) => { release = resolve; });
  });
  const first = h.submit(payload);
  await entered;
  const second = h.submit({ ...payload });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(calls, 1);
  release(accepted);
  const results = await Promise.all([first, second]);
  assert.equal(results[0].delivery, "email");
  assert.match(results[0].message, /submitted for private review/);
  assert.doesNotMatch(results[0].message, /received|inbox/i);
  assert.equal(results[1].inquiryId, results[0].inquiryId);
  assert.equal(h.events.filter((event) => event.event === "delivery_success").length, 1);
  assert.equal(h.metrics.filter((metric) => metric.event === "inquiry_delivery_success").length, 1);
  const repeat = await h.submit(payload);
  assert.equal(repeat.delivery, "duplicate");
  assert.match(repeat.message, /already submitted for private review/);
  assert.doesNotMatch(repeat.message, /received|already have/i);
  assert.equal(repeat.inquiryId, results[0].inquiryId);
  assert.equal(calls, 1);
});

test("structured fingerprints distinguish delimiter-containing details", async () => {
  let calls = 0;
  const h = harness(async () => { calls += 1; return accepted; });
  const first = await h.submit({ ...payload, optionalDetails: { a: "x&b=y" } });
  const second = await h.submit({ ...payload, optionalDetails: { a: "x", b: "y" } });
  assert.equal(second.delivery, "email");
  assert.notEqual(first.inquiryId, second.inquiryId);
  assert.equal(calls, 2);
});

test("equivalent detail ordering deduplicates, expired receipts allow another review", async () => {
  let calls = 0;
  const h = harness(async () => { calls += 1; return accepted; });
  await h.submit({ ...payload, optionalDetails: { a: "one", b: "two" } });
  const repeat = await h.submit({ ...payload, optionalDetails: { b: "two", a: "one" } });
  assert.equal(repeat.delivery, "duplicate");
  h.advance(16 * 60 * 1000);
  assert.equal((await h.submit({ ...payload, optionalDetails: { a: "one", b: "two" } })).delivery, "email");
  assert.equal(calls, 2);
});

test("a retry after email preparation keeps the reference and provider envelope", async () => {
  const attempts = [];
  const h = harness(async (mail) => {
    attempts.push(mail);
    return attempts.length === 1 ? { ok: false } : accepted;
  });
  const fallback = await h.submit({ ...payload, sourcePage: "/china/shanxi", sourceLabel: "Footer",
    optionalDetails: { timing: "Late autumn", avoidances: "Long stair climbs" } });
  assert.equal(fallback.delivery, "mailto");
  assert.match(fallback.mailtoHref, /^mailto:owner@example.test\?/);
  assert.match(fallback.message, /could not confirm direct receipt/);
  assert.equal(fallback.preparedEmail.body.includes(payload.shortNote), true);
  assert.equal(fallback.preparedEmail.subject.includes(fallback.inquiryId), true);
  const shortDraft = new URL(fallback.mailtoHref);
  assert.equal(shortDraft.searchParams.get("body"), fallback.preparedEmail.body.replace(/\n/g, "\r\n"));
  assert.equal(shortDraft.searchParams.get("subject"), fallback.preparedEmail.subject);
  h.advance(5000);
  const delivered = await h.submit({ ...payload, sourcePage: "/inquiry", sourceLabel: "Header",
    optionalDetails: { avoidances: "Long stair climbs", timing: "Late autumn" } });
  assert.equal(delivered.delivery, "email");
  assert.equal(delivered.preparedEmail, undefined);
  assert.equal(delivered.inquiryId, fallback.inquiryId);
  assert.equal(attempts.length, 2);
  assert.deepEqual(attempts[1], attempts[0]);
  assert.deepEqual(h.events.map(({ event, inquiryId }) => ({ event, inquiryId })), [
    { event: "delivery_fallback", inquiryId: fallback.inquiryId },
    { event: "delivery_success", inquiryId: fallback.inquiryId }
  ]);
  assert.equal(h.events[0].sourcePage, "/china/shanxi");
  assert.equal(h.events[1].sourcePage, "/inquiry");
});

test("a failed attempt keeps its reference for a fixed window without suppressing retries", async () => {
  const attempts = [];
  const h = harness(async (mail) => { attempts.push(mail); return { ok: false }; });
  const first = await h.submit(payload);
  h.advance(14 * 60 * 1000);
  const retry = await h.submit(payload);
  assert.equal(retry.delivery, "mailto");
  assert.equal(retry.inquiryId, first.inquiryId);
  assert.deepEqual(retry.preparedEmail, first.preparedEmail);
  h.advance(2 * 60 * 1000);
  const later = await h.submit(payload);
  assert.equal(later.delivery, "mailto");
  assert.notEqual(later.inquiryId, first.inquiryId);
  assert.equal(attempts.length, 3);
});

test("different valid content is not attached to a previous fallback reference", async () => {
  const h = harness(async () => ({ ok: false }));
  const first = await h.submit(payload);
  const changed = await h.submit({ ...payload, shortNote: "Prefer one day near Datong." });
  assert.notEqual(first.inquiryId, changed.inquiryId);
  assert.ok(changed.preparedEmail.body.includes("Prefer one day near Datong."));
});

test("concurrent unconfigured results log once and keep one reference for later retries", async () => {
  let calls = 0;
  const h = harness(async () => { calls++; await new Promise(setImmediate); return { ok: false }; }, "");
  const concurrent = await Promise.all([h.submit(payload), h.submit(payload)]);
  assert.ok(concurrent.every(({ errorCode }) => errorCode === "delivery_unconfigured"));
  assert.equal(calls, 1);
  assert.equal(h.events.filter(({ event }) => event === "delivery_unconfigured").length, 1);
  await h.submit(payload);
  assert.equal(calls, 2);
  assert.equal(new Set(h.events.map(({ inquiryId }) => inquiryId)).size, 1);
});

test("public email recovery never reveals a private delivery inbox", async () => {
  const h = harness(async () => ({ ok: false }), "private-inbox@example.test", "public-contact@example.test");
  const result = await h.submit(payload);
  assert.equal(result.contactEmail, "public-contact@example.test");
  assert.match(result.mailtoHref, /^mailto:public-contact@example.test\?/);
  assert.equal(JSON.stringify(result).includes("private-inbox@example.test"), false);
});

test("manual recovery retains a long inquiry without exposing internal response instructions", async () => {
  const h = harness(async () => ({ ok: false }));
  const optionalDetails = Object.fromEntries(Array.from({ length: 32 }, (_, i) =>
    [`detail${i}`, `Optional detail ${i}: ${"test context ".repeat(59)}`]
  ));
  const result = await h.submit({ ...payload, optionalDetails });
  assert.equal(result.delivery, "mailto");
  const draft = result.preparedEmail;
  assert.ok(encodeURIComponent(draft.body).length > 30000, "Fixture must exercise a long encoded draft");
  const url = new URL(result.mailtoHref);
  assert.equal(url.searchParams.has("body"), false);
  assert.ok(result.mailtoHref.length <= 1800);
  assert.equal(draft.subject, url.searchParams.get("subject"));
  for (const value of Object.values(optionalDetails)) assert.ok(draft.body.includes(value.trim()));
  assert.equal(draft.body.includes("First-response standard (internal)"), false);
  assert.equal(JSON.stringify([h.events, h.metrics]).includes(payload.shortNote), false);
});

test("the prefill budget counts the encoded URI, not the original text length", async () => {
  const h = harness(async () => ({ ok: false }));
  const shortNote = "山".repeat(300);
  const result = await h.submit({ ...payload, shortNote });
  assert.equal(result.delivery, "mailto");
  assert.ok(result.preparedEmail.body.length < 1800);
  assert.equal(new URL(result.mailtoHref).searchParams.has("body"), false);
  assert.ok(result.preparedEmail.body.includes(shortNote));
});

test("unencodable inquiry text still returns a full manual draft and its reference", async () => {
  const h = harness(async () => ({ ok: false }));
  const shortNote = "A pasted broken character: \ud800. Keep the ending.";
  const result = await h.submit({ ...payload, shortNote });
  assert.equal(result.delivery, "mailto");
  assert.ok(result.preparedEmail.body.includes(shortNote));
  assert.equal(result.summary.shortNote, shortNote);
  assert.equal(new URL(result.mailtoHref).searchParams.has("body"), false);
  assert.equal(new URL(result.mailtoHref).searchParams.get("subject"), result.preparedEmail.subject);
  assert.ok(result.preparedEmail.subject.includes(result.inquiryId));
  assert.equal(h.events.filter(({ event }) => event === "delivery_fallback").length, 1);
  assert.doesNotMatch(JSON.stringify([h.events, h.metrics]), /Keep the ending/);
});

test("well-formed Chinese and emoji still prefill a short recovery message", async () => {
  const h = harness(async () => ({ ok: false }));
  const shortNote = "\u5c71\u897f \u{1f3d4} & family\nNext spring.";
  const result = await h.submit({ ...payload, shortNote });
  assert.equal(result.delivery, "mailto");
  assert.ok(result.preparedEmail.body.includes(shortNote));
  const body = new URL(result.mailtoHref).searchParams.get("body");
  assert.equal(body, result.preparedEmail.body.replace(/\n/g, "\r\n"));
});

test("overlong traveler content is rejected rather than silently shortened", async () => {
  let calls = 0;
  const h = harness(async () => { calls += 1; return accepted; });
  for (const change of [
    { name: "N".repeat(121) },
    { shortNote: "N".repeat(1201) },
    { optionalDetails: { foodPreferences: "N".repeat(801) } }
  ]) {
    const result = await h.submit({ ...payload, ...change });
    assert.equal(result.ok, false, "Oversized content must not be accepted partially");
    assert.ok(result.fieldError);
  }
  assert.equal(calls, 0);
});

test("content at supported limits retains its last character", async () => {
  let sent;
  const h = harness(async (inquiry) => { sent = inquiry; return accepted; });
  const shortNote = "N".repeat(1199) + "Z";
  const detail = "D".repeat(799) + "Z";
  const result = await h.submit({ ...payload, shortNote, optionalDetails: { foodPreferences: detail } });
  assert.equal(result.delivery, "email");
  assert.ok(sent.body.includes(shortNote));
  assert.ok(sent.body.includes(detail));
});

test("missing contact configuration stays a failure, not a duplicate", async () => {
  const h = harness(async () => ({ ok: false }), "");
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const result = await h.submit(payload);
    assert.equal(result.ok, false);
    assert.equal(result.errorCode, "delivery_unconfigured");
    assert.equal(result.mailtoHref, undefined);
  }
});

test("validation prevents delivery and operational logs omit personal content", async () => {
  let calls = 0;
  const h = harness(async () => { calls += 1; return accepted; });
  for (const invalid of [{ name: "" }, { email: "invalid" }, { shortNote: "" }, { intentType: "other" }]) {
    assert.equal((await h.submit({ ...payload, ...invalid })).ok, false);
  }
  assert.equal(calls, 0);
  await h.submit(payload);
  const logs = JSON.stringify([h.events, h.metrics]);
  for (const privateValue of [payload.name, payload.email, payload.shortNote]) {
    assert.equal(logs.includes(privateValue), false);
  }
});

test("a blocked submission never returns a receipt or starts delivery", async () => {
  let calls = 0;
  const h = harness(async () => { calls++; return accepted; });
  const result = await h.submit({ ...payload, honeypot: "SYNTHETIC_AUTOFILL" });
  assert.equal(result.ok, false);
  assert.equal(result.inquiryId, undefined);
  assert.equal(result.delivery, undefined);
  assert.equal(result.mailtoHref, undefined);
  assert.match(result.message, /could not submit/i);
  assert.equal(calls, 0);
  assert.deepEqual(h.events.map(({ event }) => event), ["honeypot_rejected"]);
  assert.doesNotMatch(JSON.stringify(h.events), /SYNTHETIC_AUTOFILL|traveler@example\.test/);
});

test("elapsed time blocks rapid submissions without depending on the visitor's clock", async () => {
  let calls = 0;
  const h = harness(async () => { calls++; return accepted; });
  const clockAhead = h.now() + 5 * 60 * 1000;
  const rapid = await h.submit({ ...payload, formElapsedMs: 899 });
  assert.equal(rapid.ok, false);
  assert.equal(rapid.inquiryId, undefined);
  assert.equal(calls, 0);
  assert.equal(h.events[0].event, "timing_rejected");
  const paced = await h.submit({ ...payload, formElapsedMs: 900, startedAt: clockAhead });
  assert.equal(paced.delivery, "email");
  assert.equal(calls, 1);
});

test("older clients still reject a short positive age, but not a clock ahead of the server", async () => {
  const h = harness(async () => accepted);
  assert.equal((await h.submit({ ...payload, startedAt: h.now() - 500 })).ok, false);
  assert.equal((await h.submit({ ...payload, startedAt: h.now() + 5 * 60 * 1000 })).delivery, "email");
  assert.deepEqual(h.events.map(({ event }) => event), ["timing_rejected", "delivery_success"]);
});

test("a missing or non-object submission is declined without a server exception", async () => {
  const h = harness(async () => assert.fail("Malformed input must not start delivery"));
  for (const value of [undefined, null, "fixture", []]) {
    const result = await h.submit(value);
    assert.equal(result.ok, false);
    assert.equal(result.inquiryId, undefined);
  }
  assert.equal(h.events.length, 0);
});

test("accepted delivery retains its anonymous funnel session", async () => {
  let delivered;
  const h = harness(async (inquiry) => { delivered = inquiry; return accepted; });
  const sessionId = "04f3afbb-2097-48b1-832e-7e15eea08c03";
  await h.submit({ ...payload, sessionId });
  assert.equal(h.metrics[0].sessionId, sessionId);
  assert.equal(h.events[0].sessionId, sessionId);
  assert.equal(delivered.body.includes(sessionId), false);
});

test("free-form identity cannot become an anonymous session ID", async () => {
  for (const sessionId of [payload.email, payload.name, "", null, 42, "session-email@example.test"]) {
    assert.equal(normalizeMetricSessionId(sessionId), "");
    const h = harness(async () => accepted);
    await h.submit({ ...payload, sessionId });
    assert.equal(h.metrics[0].sessionId, "");
    assert.equal(h.events[0].sessionId, "");
  }
  assert.equal(normalizeMetricSessionId("session-mgz30ym0-2jh8s7k"), "session-mgz30ym0-2jh8s7k");
});
