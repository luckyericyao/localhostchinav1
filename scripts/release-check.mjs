import { execFileSync, spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const productionUrl = "https://localhostglobal.vercel.app";
const productionRef = "refs/heads/main";
const productionSmoke = fileURLToPath(new URL("site-smoke.mjs", import.meta.url));
const productionRemotes = new Set([
  "https://github.com/luckyericyao/localhostchinav1.git",
  "https://github.com/luckyericyao/localhostchinav1",
  "git@github.com:luckyericyao/localhostchinav1.git",
  "ssh://git@github.com/luckyericyao/localhostchinav1.git"
]);

function git(args) {
  try {
    return execFileSync("git", args, {
      encoding: "utf8",
      env: { ...process.env, GIT_TERMINAL_PROMPT: "0", GCM_INTERACTIVE: "never" },
      stdio: ["ignore", "pipe", "pipe"],
      timeout: 15000
    });
  } catch {
    // Git transport diagnostics may include configured remote credentials.
    throw new Error("Could not read GitHub origin/main. Check the remote and connection, then retry.");
  }
}

export function parseProductionRevision(output) {
  const [revision, ref, extra] = output.trim().split("\t");
  if (revision.length !== 40 || /[^0-9a-f]/.test(revision) || ref !== productionRef || extra !== undefined) {
    throw new Error("GitHub did not return exactly one full revision for main.");
  }
  return revision;
}

function resolveRevision() {
  const remote = git(["remote", "get-url", "origin"]).trim();
  if (!productionRemotes.has(remote)) {
    throw new Error("Origin must point to luckyericyao/localhostchinav1 to verify production.");
  }
  return parseProductionRevision(git(["ls-remote", "--exit-code", "origin", productionRef]));
}

export function checkProductionRelease({ readRevision = resolveRevision, runSmoke = spawnSync } = {}) {
  const revision = readRevision();
  const result = runSmoke(process.execPath, [productionSmoke], {
    env: { ...process.env, SITE_URL: productionUrl, SITE_REVISION: revision, SMOKE_READ_ONLY: "1" },
    stdio: "inherit",
    timeout: 120000
  });
  if (result.status !== 0) {
    throw new Error(`Production smoke did not pass for ${revision}.`);
  }
  const current = readRevision();
  if (current !== revision) {
    throw new Error(`GitHub main moved from ${revision} to ${current} during verification. Run the check again.`);
  }
  return revision;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  try {
    const revision = checkProductionRelease();
    console.log(`Verified ${productionUrl} serves GitHub main at ${revision}.`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
