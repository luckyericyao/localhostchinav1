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

test("pins the production alias, read-only mode, and the live main SHA between two remote reads", () => {
  const steps = [];
  const revision = checkProductionRelease({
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

test("does not verify a smoke failure, missing exit status, or a moving remote", () => {
  for (const status of [1, null]) {
    assert.throws(() => checkProductionRelease({
      readRevision: () => first,
      runSmoke: () => ({ status })
    }), /Production smoke did not pass/);
  }

  const revisions = [first, next];
  assert.throws(() => checkProductionRelease({
    readRevision: () => revisions.shift(),
    runSmoke: () => ({ status: 0 })
  }), /GitHub main moved/);
});

test("does not start smoke when the remote cannot be read", () => {
  let started = false;
  assert.throws(() => checkProductionRelease({
    readRevision() { throw new Error("remote unavailable"); },
    runSmoke() { started = true; }
  }), /remote unavailable/);
  assert.equal(started, false);
});
