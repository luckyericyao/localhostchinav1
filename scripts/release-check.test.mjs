import assert from "node:assert/strict";
import test from "node:test";
import { checkProductionRelease, parseProductionRevision } from "./release-check.mjs";

const first = "a".repeat(40);
const next = "b".repeat(40);
const main = "refs/heads/main";

test("reads exactly one full Git revision for main", () => {
  assert.equal(parseProductionRevision(`${first}\t${main}\n`), first);
  for (const invalid of [
    "",
    `abc\t${main}`,
    `${first.toUpperCase()}\t${main}`,
    `${first}\trefs/heads/other`,
    `${first}\t${main}\n${next}\t${main}`
  ]) {
    assert.throws(() => parseProductionRevision(invalid), /exactly one full revision/);
  }
});

test("pins the production alias, read-only mode, and the live main SHA between two remote reads", async () => {
  const steps = [];
  const revision = await checkProductionRelease({
    readRevision() {
      steps.push("remote");
      return first;
    },
    runSmoke(command, [script], { env }) {
      steps.push("smoke");
      assert.equal(command, process.execPath);
      assert.match(script, /site-smoke\.mjs$/);
      assert.equal(env.SITE_URL, "https://localhostglobal.vercel.app");
      assert.equal(env.SITE_REVISION, first);
      assert.equal(env.SMOKE_READ_ONLY, "1");
      return { status: 0 };
    }
  });
  assert.equal(revision, first);
  assert.deepEqual(steps, ["remote", "smoke", "remote"]);
});

test("does not verify a smoke failure, missing exit status, or a moving remote", async () => {
  for (const status of [1, null]) {
    await assert.rejects(checkProductionRelease({
      readRevision: () => first,
      runSmoke: () => ({ status }),
      waitForPropagation: true,
      pause: () => assert.fail("A hard smoke failure must not be retried")
    }), /Production smoke did not pass/);
  }

  const revisions = [first, next];
  await assert.rejects(checkProductionRelease({
    readRevision: () => revisions.shift(),
    runSmoke: () => ({ status: 0 })
  }), /GitHub main moved/);
});

test("does not start smoke when the remote cannot be read", async () => {
  let started = false;
  await assert.rejects(checkProductionRelease({
    readRevision() { throw new Error("remote unavailable"); },
    runSmoke() { started = true; }
  }), /remote unavailable/);
  assert.equal(started, false);
});

test("wait mode reruns the full smoke against the same SHA after a propagation mismatch", async () => {
  const steps = [];
  const results = [2, 0];
  assert.equal(await checkProductionRelease({
    readRevision() { steps.push("remote"); return first; },
    runSmoke(command, args, { env }) {
      assert.equal(env.SITE_REVISION, first);
      assert.equal(env.SMOKE_READ_ONLY, "1");
      steps.push("smoke");
      return { status: results.shift() };
    },
    waitForPropagation: true,
    pause(ms) { steps.push(ms); },
    warn(message) { assert.match(message, /Retrying the full read-only check/); }
  }), first);
  assert.deepEqual(steps, ["remote", "smoke", 5000, "remote", "smoke", "remote"]);
});

test("wait mode is bounded and off by default", async () => {
  for (const [waitForPropagation, expectedAttempts] of [[false, 1], [true, 3]]) {
    let attempts = 0;
    await assert.rejects(checkProductionRelease({
      readRevision: () => first,
      runSmoke() { attempts += 1; return { status: 2 }; },
      waitForPropagation,
      pause() {},
      warn() {}
    }), /Not every page serves/);
    assert.equal(attempts, expectedAttempts);
  }
});

test("wait mode stops if main moves before a retry", async () => {
  const revisions = [first, next];
  let attempts = 0;
  await assert.rejects(checkProductionRelease({
    readRevision: () => revisions.shift(),
    runSmoke() { attempts += 1; return { status: 2 }; },
    waitForPropagation: true,
    pause() {},
    warn() {}
  }), /GitHub main moved/);
  assert.equal(attempts, 1);
});
