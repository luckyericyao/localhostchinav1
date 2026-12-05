import { execFileSync, spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { requestSmokeResource } from "./smoke-request.mjs";

const productionUrl = "https://localhostglobal.vercel.app";
const legacyUrl = "https://localhostchinav1.vercel.app";
const savedInquiryPath = "/inquiry?type=traveler&route=shaolin&sourcePage=%2Fchina%2Fshaolin";
const productionRef = "refs/heads/main";
const productionSmoke = fileURLToPath(new URL("site-smoke.mjs", import.meta.url));
const productionRemotes = new Set([
  "https://github.com/luckyericyao/localhostchinav1.git",
  "https://github.com/luckyericyao/localhostchinav1",
  "git@github.com:luckyericyao/localhostchinav1.git",
  "ssh://git@github.com/luckyericyao/localhostchinav1.git"
]);

function git(args, { run, warn, retryTransport = false }) {
  const read = () => run("git", args, {
    encoding: "utf8",
    env: { ...process.env, LC_ALL: "C", GIT_TERMINAL_PROMPT: "0", GCM_INTERACTIVE: "never" },
    stdio: ["ignore", "pipe", "pipe"],
    timeout: 15000
  });
  try {
    return read();
  } catch (error) {
    const temporary = error?.code === "ETIMEDOUT" || error?.code === "ECONNRESET" ||
      /connection reset by peer|(?:connection|operation) timed out|could not resolve host/i.test(error?.stderr ?? "");
    if (retryTransport && temporary) {
      warn("Temporary connection error reading GitHub main. Retrying this read once.");
      try {
        return read();
      } catch {
        // Report the same credential-free error after a failed retry.
      }
    }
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

export function readProductionRevision({ run = execFileSync, warn = console.warn } = {}) {
  const remote = git(["remote", "get-url", "origin"], { run, warn }).trim();
  if (!productionRemotes.has(remote)) {
    throw new Error("Origin must point to luckyericyao/localhostchinav1 to verify production.");
  }
  return parseProductionRevision(git(["ls-remote", "--exit-code", "origin", productionRef], {
    run, warn, retryTransport: true
  }));
}

export async function verifyLegacyInquiryRedirect(request = fetch) {
  const expected = `${productionUrl}${savedInquiryPath}`;
  const response = await requestSmokeResource(`${legacyUrl}${savedInquiryPath}`, { method: "HEAD" }, request);
  if (response.status !== 308 || response.headers.get("location") !== expected) {
    throw new Error("Legacy inquiry link must permanently redirect to production with the route and source parameters intact.");
  }
}

export async function checkProductionRelease({
  readRevision = readProductionRevision,
  runSmoke = spawnSync,
  verifyLegacy = verifyLegacyInquiryRedirect,
  waitForPropagation = false,
  pause = delay,
  warn = console.warn
} = {}) {
  const revision = readRevision();
  const smokeOptions = {
    env: { ...process.env, SITE_URL: productionUrl, SITE_REVISION: revision, SMOKE_READ_ONLY: "1" },
    stdio: "inherit",
    timeout: 120000
  };
  const verifyMain = () => {
    const current = readRevision();
    if (current !== revision) {
      throw new Error(`GitHub main moved from ${revision} to ${current} during verification. Run the check again.`);
    }
  };
  let retriesLeft = waitForPropagation ? 2 : 0;
  let result = runSmoke(process.execPath, [productionSmoke], smokeOptions);
  // Site smoke uses status 2 only for revision mismatches without other failures.
  while (result.status === 2 && retriesLeft > 0) {
    retriesLeft -= 1;
    warn(`Some pages are not yet serving ${revision}. Retrying the full read-only check in 5 seconds.`);
    await pause(5000);
    verifyMain();
    result = runSmoke(process.execPath, [productionSmoke], smokeOptions);
  }
  if (result.status === 2) throw new Error(`Not every page serves ${revision} yet.`);
  if (result.status !== 0) throw new Error(`Production smoke did not pass for ${revision}.`);
  await verifyLegacy();
  verifyMain();
  return revision;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  try {
    const args = process.argv.slice(2);
    if (args.length > 1 || (args.length === 1 && args[0] !== "--wait")) {
      throw new Error("Usage: pnpm release:check [--wait]");
    }
    const revision = await checkProductionRelease({ waitForPropagation: args[0] === "--wait" });
    console.log("Verified legacy inquiry redirect preserves the route and source parameters.");
    console.log(`Verified ${productionUrl} serves GitHub main at ${revision}.`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
