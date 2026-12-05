import assert from "node:assert/strict";
import test from "node:test";
import { checkProductionRelease, parseProductionRevision, readProductionRevision, verifyLegacyInquiryRedirect } from "./release-check.mjs";

const first = "a".repeat(40);
const next = "b".repeat(40);
const main = "refs/heads/main";
const github = "https://github.com/luckyericyao/localhostchinav1.git";

function gitFixture(results, remote = github) {
  let reads = 0;
  const warnings = [];
  return {
    get reads() { return reads; },
    warnings,
    readRevision: () => readProductionRevision({
      warn(message) { warnings.push(message); },
      run(command, args, { env, timeout, stdio }) {
        assert.equal(command, "git");
        assert.equal(env.GIT_TERMINAL_PROMPT, "0");
        assert.equal(env.GCM_INTERACTIVE, "never");
        assert.equal(timeout, 15000);
        assert.deepEqual(stdio, ["ignore", "pipe", "pipe"]);
        if (args[0] === "remote") {
          assert.deepEqual(args, ["remote", "get-url", "origin"]);
          return remote + "\n";
        }
        assert.deepEqual(args, ["ls-remote", "--exit-code", "origin", main]);
        const result = results[reads++];
        if (result instanceof Error) throw result;
        return result;
      }
    })
  };
}

test("retries a read-only Git transport failure once without exposing its diagnostics", () => {
  const reset = Object.assign(new Error("PRIVATE TRANSPORT DETAIL"), { stderr: "Recv failure: Connection reset by peer" });
  for (const failure of [reset, Object.assign(new Error("PRIVATE DETAIL"), { code: "ETIMEDOUT" })]) {
    const fixture = gitFixture([failure, `${first}\t${main}\n`]);
    assert.equal(fixture.readRevision(), first);
    assert.equal(fixture.reads, 2);
    assert.deepEqual(fixture.warnings, ["Temporary connection error reading GitHub main. Retrying this read once."]);
  }
  const fixture = gitFixture([reset, reset]);
  assert.throws(fixture.readRevision, { message: "Could not read GitHub origin/main. Check the remote and connection, then retry." });
  assert.equal(fixture.reads, 2);
  assert.equal(fixture.warnings.length, 1);
});

test("does not retry denied access, invalid Git output, or an unexpected remote", () => {
  const denied = gitFixture([Object.assign(new Error("PRIVATE CREDENTIAL"), { stderr: "Authentication failed" })]);
  assert.throws(denied.readRevision, { message: "Could not read GitHub origin/main. Check the remote and connection, then retry." });
  assert.equal(denied.reads, 1);
  assert.deepEqual(denied.warnings, []);

  const invalid = gitFixture([`bad\t${main}\n`]);
  assert.throws(invalid.readRevision, /exactly one full revision/);
  assert.equal(invalid.reads, 1);

  const wrongOrigin = gitFixture([], "https://example.org/elsewhere.git");
  assert.throws(wrongOrigin.readRevision, /Origin must point to/);
  assert.equal(wrongOrigin.reads, 0);
});

test("recovering the final remote read does not hide new commits on main", async () => {
  const reset = Object.assign(new Error("read failed"), { code: "ECONNRESET" });
  const fixture = gitFixture([`${first}\t${main}\n`, reset, `${next}\t${main}\n`]);
  await assert.rejects(checkProductionRelease({
    readRevision: fixture.readRevision,
    runSmoke: () => ({ status: 0 }),
    verifyLegacy() {}
  }), /GitHub main moved/);
  assert.equal(fixture.reads, 3);
});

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
    },
    verifyLegacy() { steps.push("legacy"); }
  });
  assert.equal(revision, first);
  assert.deepEqual(steps, ["remote", "smoke", "legacy", "remote"]);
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
    runSmoke: () => ({ status: 0 }),
    verifyLegacy() {}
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
    verifyLegacy() { steps.push("legacy"); },
    pause(ms) { steps.push(ms); },
    warn(message) { assert.match(message, /Retrying the full read-only check/); }
  }), first);
  assert.deepEqual(steps, ["remote", "smoke", 5000, "remote", "smoke", "legacy", "remote"]);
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

test("the saved inquiry redirect only accepts a direct 308 preserving route and source", async () => {
  const query = "type=traveler&route=shaolin&sourcePage=%2Fchina%2Fshaolin";
  const target = `https://localhostglobal.vercel.app/inquiry?${query}`;
  const probe = (status, location) => verifyLegacyInquiryRedirect(async (url, options) => {
    assert.equal(url, `https://localhostchinav1.vercel.app/inquiry?${query}`);
    assert.equal(options.method, "HEAD");
    assert.equal(options.redirect, "manual");
    return new Response(null, { status, headers: { location } });
  });
  await probe(308, target);
  for (const [status, location] of [
    [302, target],
    [308, target.replace("&route=shaolin", "")],
    [308, target.replace("localhostglobal.vercel.app", "other.example")]
  ]) {
    await assert.rejects(probe(status, location), /Legacy inquiry link/);
  }
});

test("a failed legacy redirect prevents release verification even when the canonical smoke passes", async () => {
  await assert.rejects(checkProductionRelease({
    readRevision: () => first,
    runSmoke: () => ({ status: 0 }),
    verifyLegacy() { throw new Error("Legacy redirect unavailable"); },
    waitForPropagation: true,
    pause() { assert.fail("A redirect failure must not be retried"); }
  }), /Legacy redirect unavailable/);
});
