import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const script = fileURLToPath(new URL("./site-smoke.mjs", import.meta.url));
const hostsHtml = [
  "<title>Hosts</title>",
  '<link rel="canonical" href="https://localhostglobal.vercel.app/hosts">',
  '<meta property="og:url" content="https://localhostglobal.vercel.app/hosts">',
  '<meta property="og:title" content="Local Hosts">'
].join("");
const capture = `const pages = [];
let droppedShareRequest = false;
globalThis.fetch = async (url, options) => {
  const method = options.method ?? "GET";
  const path = new URL(url).pathname;
  console.log("REQUEST " + JSON.stringify({ url, method, redirect: options.redirect }));
  const revisionCase = process.env.SMOKE_TEST_REVISION;
  if (revisionCase) {
    if (method === "HEAD") {
      if (revisionCase === "dropped-share" && path === "/images/shanghai-bund-walk.png" && !droppedShareRequest) {
        droppedShareRequest = true;
        throw new TypeError("fetch failed", { cause: { code: "ECONNRESET" } });
      }
      if (revisionCase === "missing-asset") return new Response(null, { status: 404 });
      return new Response(null, { headers: { "content-type": "image/png", "content-length": "10" } });
    }
    if (path === "/sitemap.xml") {
      return new Response(pages.map(path => "<loc>https://localhostglobal.vercel.app" + (path === "/" ? "" : path) + "</loc>").join(""));
    }
    if (["/china/beijing", "/page-not-found-check"].includes(path)) {
      return new Response('<meta name="robots" content="noindex">Page not found. Explore China Routes Return home', { status: 404 });
    }
    pages.push(path);
    const headers = revisionCase === "missing-header" && path === "/" ? {} : { "x-localhost-revision": "a".repeat(40) };
    return new Response("Earlier revision", { headers });
  }
  if (method === "GET" && process.env.SMOKE_TEST_ROUTE_CONTENT === "1") {
    if (path === "/") return new Response("<title>Broken home page</title>");
    if (path === "/hosts") return new Response(${JSON.stringify(hostsHtml)});
  }
  if (method === "HEAD" && process.env.SMOKE_TEST_IMAGES === "1") {
    const cases = {
      "/images/china-ancient-landscape.png": { status: 404 },
      "/images/real-ancient-china-hero.png": { status: 302, headers: { location: "https://other.example/" } },
      "/images/shanxi-ancient-grotto.png": { headers: { "content-type": "text/html", "content-length": "112" } },
      "/images/shaolin-temple-gate.png": { headers: { "content-type": "image/png", "content-length": "0" } }
    };
    return new Response(null, cases[path] ?? { headers: { "content-type": "image/png", "content-length": "28345" } });
  }
  return new Response(null, {
    status: 308, headers: { location: "https://other.example/" }
  });
};`;
const preload = `data:text/javascript,${encodeURIComponent(capture)}`;

for (const [site, flag, expectedPosts] of [
  ["https://localhostglobal.vercel.app", "0", 0],
  ["http://localhost.example:3118", "0", 0],
  ["http://127.0.0.1:3118", "1", 0],
  ["http://127.0.0.1:3118", "0", 6]
]) {
  test(`smoke requests stay on ${site} (read-only flag: ${flag})`, () => {
    const result = spawnSync(process.execPath, ["--import", preload, script], {
      encoding: "utf8",
      env: { SITE_URL: site, SMOKE_READ_ONLY: flag },
      timeout: 5000
    });

    assert.equal(result.status, 1, result.error?.message);
    assert.match(result.stderr, /FAIL \/: HTTP 308/);
    const requests = result.stdout.split("\n").filter((line) => line.startsWith("REQUEST "))
      .map((line) => JSON.parse(line.slice("REQUEST ".length)));
    assert.ok(requests.length >= 20);
    assert.ok(requests.every(({ url, redirect }) => new URL(url).origin === site && redirect === "manual"));
    const images = requests.filter(({ method }) => method === "HEAD");
    assert.equal(images.length, 9);
    assert.ok(images.every(({ url }) => /^\/images\/[^/]+\.png$/.test(new URL(url).pathname)));
    const posts = requests.filter(({ method }) => method === "POST");
    assert.equal(posts.length, expectedPosts);
    assert.ok(posts.every(({ url }) => new URL(url).pathname === "/api/analytics"));
  });
}

test("share image checks reject missing, redirected, non-image, and empty assets", () => {
  const result = spawnSync(process.execPath, ["--import", preload, script], {
    encoding: "utf8",
    env: { SITE_URL: "https://localhostglobal.vercel.app", SMOKE_TEST_IMAGES: "1" },
    timeout: 5000
  });
  assert.equal(result.status, 1, result.error?.message);
  assert.match(result.stderr, /FAIL \/images\/china-ancient-landscape\.png: .+HTTP 404/);
  assert.match(result.stderr, /FAIL \/images\/real-ancient-china-hero\.png: .+HTTP 302/);
  assert.match(result.stderr, /FAIL \/images\/shanxi-ancient-grotto\.png: .+text\/html/);
  assert.match(result.stderr, /FAIL \/images\/shaolin-temple-gate\.png: .+length 0\)/);
  assert.match(result.stdout, /PASS \/images\/temple-of-heaven-centered-hero\.png: PNG share image \(28345 bytes\)/);
});

test("an HTTP 200 with missing content is not logged as a passing page", () => {
  const result = spawnSync(process.execPath, ["--import", preload, script], {
    encoding: "utf8",
    env: { SITE_URL: "http://127.0.0.1:3118", SMOKE_READ_ONLY: "1", SMOKE_TEST_ROUTE_CONTENT: "1" },
    timeout: 5000
  });
  assert.equal(result.status, 1, result.error?.message);
  assert.match(result.stderr, /^FAIL \/: missing expected content: China\./m);
  assert.match(result.stderr, /^FAIL \/: canonical and Open Graph URLs/m);
  assert.doesNotMatch(result.stdout, /^PASS \/ \(/m);
  assert.match(result.stdout, /^PASS \/hosts \(\d+ bytes\)$/m);
  assert.doesNotMatch(result.stderr, /^FAIL \/hosts:/m);
});

test("only a pure revision mismatch is retryable", () => {
  for (const [revisionCase, status] of [["stale", 2], ["missing-header", 1], ["missing-asset", 1]]) {
    const result = spawnSync(process.execPath, ["--import", preload, script], {
      encoding: "utf8",
      env: { SITE_URL: "http://127.0.0.1:3118", SMOKE_READ_ONLY: "1", SITE_REVISION: "b".repeat(40), SMOKE_TEST_REVISION: revisionCase },
      timeout: 5000
    });
    assert.equal(result.status, status, result.stderr);
    assert.match(result.stderr, /^PENDING \/china: expected revision/m);
    assert.doesNotMatch(result.stdout, /^PASS \/china \(/m);
  }
});

test("a transient share-image failure does not mask a revision mismatch or cause a write", () => {
  const result = spawnSync(process.execPath, ["--import", preload, script], {
    encoding: "utf8",
    env: {
      SITE_URL: "https://localhostglobal.vercel.app",
      SITE_REVISION: "b".repeat(40),
      SMOKE_TEST_REVISION: "dropped-share"
    },
    timeout: 5000
  });
  assert.equal(result.status, 2, result.stderr);
  assert.match(result.stderr, /Retrying HEAD \/images\/shanghai-bund-walk\.png/);
  assert.match(result.stderr, /^PENDING \/china: expected revision/m);
  assert.match(result.stdout, /^PASS \/images\/shanghai-bund-walk\.png:/m);
  const requests = result.stdout.split("\n").filter((line) => line.startsWith("REQUEST "))
    .map((line) => JSON.parse(line.slice("REQUEST ".length)));
  assert.equal(requests.filter(({ url }) => url.endsWith("/images/shanghai-bund-walk.png")).length, 2);
  assert.equal(requests.filter(({ method }) => method === "HEAD").length, 10);
  assert.ok(requests.every(({ method, redirect }) => method !== "POST" && redirect === "manual"));
});
