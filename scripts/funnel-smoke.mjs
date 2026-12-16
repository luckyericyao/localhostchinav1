import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const baseUrl = process.env.SITE_URL || "http://127.0.0.1:3118";
const navigationInquiry = (page, source) => page.locator(`${source} [data-track-source="${source}"]`);
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true
});

try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const metrics = [];
  await page.addInitScript(() => {
    window.__funnelBeacons = [];
    navigator.sendBeacon = (_url, data) => { window.__funnelBeacons.push(data); return true; };
  });
  await page.route("**/api/analytics", (route) => {
    metrics.push(route.request().postDataJSON());
    return route.fulfill({ status: 200, body: "{}" });
  });
  await page.route("**/_vercel/insights/**", (route) =>
    route.fulfill({ status: 200, body: "" })
  );
  // Block inquiry submission entirely; this check only exercises entry behavior.
  await page.route("**/inquiry**", (route) =>
    route.request().method() === "POST" ? route.abort() : route.continue()
  );

  await page.goto(baseUrl, { waitUntil: "load" });
  await page.waitForFunction(() => window.localhostDataLayer?.some(
    (event) => event.event === "page_view" && event.path === "/"
  ));
  await page.locator('[data-track-event="route_select"][href="/china/shanxi"]').first().click();
  await page.waitForURL("**/china/shanxi");
  await page.waitForFunction(() => window.localhostDataLayer?.some(
    (event) => event.event === "route_view" && event.path === "/china/shanxi"
  ));
  for (const source of ["header", "footer"]) {
    for (const link of await navigationInquiry(page, source).all()) {
      const params = new URL(await link.getAttribute("href"), baseUrl).searchParams;
      assert.equal(params.get("sourcePage"), "/china/shanxi", "Client navigation left stale inquiry source");
      assert.equal(params.get("route"), "shanxi", "Client navigation lost route context");
    }
  }
  assert.equal(await page.locator('.chapter-opening a[href^="/inquiry"]').count(), 0,
    "The chapter opening should invite exploration, not an inquiry");
  await page.locator('[data-track-source="route_final"]').click();
  await page.waitForURL("**/inquiry?**");
  await page.locator("#inquiry-name").fill("PRIVATE TEST NAME");
  await page.locator("#inquiry-email").fill("private-test@example.test");
  await page.locator("#inquiry-short-note").fill("PRIVATE TEST INTENT");
  await page.waitForFunction(() => window.localhostDataLayer?.some(
    (event) => event.event === "inquiry_input_start"
  ));
  const events = await page.evaluate(() => window.localhostDataLayer);
  const session = events.find((event) => event.event === "page_view" && event.path === "/").sessionId;
  assert.match(session, /^[a-f0-9-]{36}$/i);
  for (const event of ["page_view", "route_select", "route_view", "request_route", "inquiry_input_start"]) {
    const matches = events.filter((item) => item.event === event);
    assert.ok(matches.length, `Missing ${event}`);
    assert.ok(matches.every((item) => item.funnelVersion === 2), event);
    assert.ok(matches.every((item) => item.sessionId === session), `${event}: session changed`);
  }
  const starts = events.filter((item) => item.event === "inquiry_input_start");
  assert.deepEqual(starts.map((item) => [item.intentType, item.route]), [["traveler", "Shanxi"]]);
  assert.equal(events.some((item) => item.event === "inquiry_submit_attempt"), false);
  for (const privateValue of ["PRIVATE TEST NAME", "private-test@example.test", "PRIVATE TEST INTENT"]) {
    assert.equal(JSON.stringify([events, metrics]).includes(privateValue), false);
  }
  console.log("PASS homepage → Shanxi → inquiry: one anonymous session, one inquiry start, no personal data or submission");

  const inquiryUrl = new URL(page.url());
  const inquiryJumps = page.locator('header a[href="#private-route"], footer a[href="#private-route"]');
  assert.equal(await inquiryJumps.count(), 3);
  for (const link of await inquiryJumps.all()) {
    await link.focus();
    await page.keyboard.press("Enter");
    assert.equal(new URL(page.url()).search, inquiryUrl.search);
    assert.equal(new URL(page.url()).hash, "#private-route");
    assert.equal(await page.locator("#private-route").evaluate((node) => node === document.activeElement), true);
    await page.keyboard.press("Tab");
    assert.equal(await page.locator("#inquiry-name").evaluate((node) => node === document.activeElement), true,
      "The inquiry jump must lead to the first input before supporting links");
    assert.equal(await page.locator("#inquiry-short-note").inputValue(), "PRIVATE TEST INTENT");
    assert.equal(await page.locator("form").getAttribute("data-track-route"), "shanxi");
    assert.equal(await page.locator("form").getAttribute("data-track-source"), "Shanxi route page");
  }
  const subsequentEvents = await page.evaluate(() => window.localhostDataLayer);
  for (const event of ["page_view", "request_route", "inquiry_input_start"]) {
    assert.equal(subsequentEvents.filter((item) => item.event === event).length,
      events.filter((item) => item.event === event).length);
  }
  console.log("PASS inquiry jumps: keyboard focus, unchanged draft and attribution, no new funnel events");

  const privateLabel = "private-attribution@example.test";
  await page.goto(`${baseUrl}/inquiry?sourcePage=${encodeURIComponent("/china/shanxi?principal=PRIVATE PRINCIPAL")}&sourceLabel=${encodeURIComponent(privateLabel)}`, { waitUntil: "load" });
  assert.equal(await page.locator("form[data-inquiry-form]").getAttribute("data-track-source"), "Inquiry page");
  await page.locator("form[data-inquiry-form]:not([inert])").waitFor();
  await page.locator("#inquiry-name").focus();
  await page.waitForFunction(() => window.localhostDataLayer?.some((item) => item.event === "inquiry_focus"));
  await page.locator("#inquiry-short-note").fill("PRIVATE NOTE");
  const privateEntryEvents = await page.evaluate(() => window.localhostDataLayer);
  const beacons = await page.evaluate(async () => Promise.all(window.__funnelBeacons.map((data) => data instanceof Blob ? data.text() : String(data))));
  assert.equal(JSON.stringify([privateEntryEvents, metrics, beacons]).includes(privateLabel), false);
  assert.equal(JSON.stringify([privateEntryEvents, metrics, beacons]).includes("PRIVATE PRINCIPAL"), false);
  const safeUrl = await page.evaluate(() => {
    const callback = window.vaq?.find(([event]) => event === "beforeSend")?.[1];
    return typeof callback === "function" ? callback({ type: "pageview", url: window.location.href })?.url : null;
  });
  assert.equal(safeUrl, `${baseUrl}/inquiry`);
  const referrerRequest = page.waitForRequest((request) => request.url().endsWith("/api/analytics"));
  await page.evaluate(() => fetch("/api/analytics", { method: "POST", body: JSON.stringify({ event: "page_view", path: "/inquiry" }) }));
  assert.equal((await referrerRequest).headers().referer, `${new URL(baseUrl).origin}/`);
  console.log("PASS private attribution: no free-form source in form markup or telemetry, automatic URL excludes query/fragment, Referer contains origin only");

  async function checkIntents(width) {
    await page.goto(baseUrl + "/inquiry", { waitUntil: "load" });
    await page.locator("form[data-inquiry-form]:not([inert])").waitFor();
    const choose = (name) => page.getByRole("button", { name, exact: true }).click();
    const note = page.locator("#inquiry-short-note");
    const entered = () => page.evaluate(() => window.localhostDataLayer.filter(
      ({ event }) => event === "inquiry_input_start" || event === "inquiry_start"
    ).map(({ intentType }) => intentType));

    await choose("Host");
    await choose("Traveler");
    await page.locator("#inquiry-name").focus();
    await page.keyboard.press("Tab");
    await note.fill("  ");
    await page.locator(".optional-toggle").click();
    await page.getByRole("checkbox").check();
    await page.locator('button[type="submit"]').first().click();
    await page.locator("#inquiry-error").waitFor();
    await page.locator('[name="companyWebsite"]').evaluate((input) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, "PRIVATE TRAP");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    assert.deepEqual(await entered(), [], "Focus, whitespace, toggles, validation and the bot trap must not start an inquiry");
    await page.locator('select[name="routeInterest"]').selectOption("Shaolin");
    assert.deepEqual(await entered(), ["traveler"]);
    await page.locator("#inquiry-name").fill("PRIVATE NAME");
    await choose("Host");
    await note.focus();
    assert.deepEqual(await entered(), ["traveler"], "Shared name and role selection must not start a host draft");
    await note.fill("PRIVATE HOST");
    await choose("Partner");
    await note.fill("PRIVATE PARTNER");
    await choose("Host");
    await note.fill("PRIVATE HOST EDIT");
    await choose("Traveler");
    await note.fill("PRIVATE TRAVELER");
    const roles = ["traveler", "host", "partner"];
    assert.deepEqual(await entered(), roles);
    const telemetry = await page.evaluate(async () => ({
      layer: window.localhostDataLayer,
      beacons: await Promise.all(window.__funnelBeacons.map(async (blob) => JSON.parse(await blob.text()))),
      vercel: window.vaq.filter(([kind]) => kind === "event").map(([, item]) => ({ event: item.name, ...item.data }))
    }));
    for (const channel of Object.values(telemetry)) {
      const edits = channel.filter((item) => item.event === "inquiry_input_start");
      assert.deepEqual(edits.map((item) => item.intentType), roles);
      assert.ok(edits.every((item) => item.funnelVersion === 2));
      assert.ok(edits.slice(1).every((item) => !item.route));
      assert.deepEqual(channel.filter((item) => item.event === "inquiry_focus").map((item) => item.intentType), roles);
      assert.equal(channel.some((item) => item.event === "inquiry_submit_attempt"), false);
    }
    assert.equal(JSON.stringify(telemetry).includes("PRIVATE"), false);
    console.log("PASS " + width + "px inquiry: focus separate, one start per edited role, no field values in telemetry");
  }

  const activeRoutes = ["shanxi", "shaolin", "huizhou", "shanghai"];
  const paths = ["/", "/china", "/journeys", "/travelers", "/hosts", "/trust",
    "/about", "/how-it-works", "/host-credits",
    ...activeRoutes.map((route) => `/china/${route}`)];
  const entrypoints = [
    ["header", 'header [data-track-source="header"]'],
    ["footer navigation", 'footer nav [data-track-source="footer"]'],
    ["footer contact", '.footer-actions [data-track-source="footer"]']
  ];

  for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 720 }]) {
    await page.setViewportSize(viewport);
    await checkIntents(viewport.width);
    for (const path of paths) {
      const response = await page.goto(`${baseUrl}${path}`, { waitUntil: "load" });
      assert.equal(response.status(), 200, path);
      for (const source of ["header", "footer"]) {
        const links = await navigationInquiry(page, source).all();
        assert.equal(links.length, source === "header" ? 1 : 2);
        for (const link of links) {
          const params = new URL(await link.getAttribute("href"), baseUrl).searchParams;
          assert.equal(params.get("sourcePage"), path, `${source} source from ${path}`);
          assert.equal(params.get("sourceLabel"), source === "header" ? "Header" : "Footer");
          assert.equal(params.get("type"), "traveler");
          const expectedRoute = activeRoutes.find((route) => path === `/china/${route}`);
          assert.equal(params.get("route"), expectedRoute || null, `${source} route from ${path}`);
        }
      }
    }

    const routeExamples = new Set();
    for (const routeName of activeRoutes) {
      for (const [source, selector] of entrypoints) {
        await page.goto(`${baseUrl}/china/${routeName}`, { waitUntil: "load" });
        if (source === "header") {
          // A previous inquiry may restore a lower scroll position on return.
          await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
          await page.locator(".discovery-menu summary").click();
        }
        await page.locator(selector).click();
        await page.waitForURL("**/inquiry?**");
        const params = new URL(page.url()).searchParams;
        assert.equal(params.get("route"), routeName);
        assert.equal(params.get("sourcePage"), `/china/${routeName}`);
        assert.equal(await page.locator(".context-card strong").innerText(),
          routeName.charAt(0).toUpperCase() + routeName.slice(1));
      }

      await page.goto(`${baseUrl}/china/${routeName}`, { waitUntil: "load" });
      await page.waitForFunction((path) => window.localhostDataLayer?.some(
        (event) => event.event === "page_view" && event.path === path
      ), `/china/${routeName}`);
      await page.locator('[data-track-source="route_final"]').press("Enter");
      await page.waitForURL("**/inquiry?**");
      await page.locator("form[data-inquiry-form]:not([inert])").waitFor();
      await page.waitForFunction(() => document.activeElement?.id === "main-content");
      assert.equal(new URL(page.url()).searchParams.get("route"), routeName);
      assert.equal(await page.locator("form").getAttribute("data-track-route"), routeName);
      const note = page.locator("#inquiry-short-note");
      assert.match(await page.locator("#short-note-label").textContent(), new RegExp(routeName, "i"));
      assert.equal(await note.inputValue(), "", "Examples must never prefill a private inquiry");
      const example = await note.getAttribute("placeholder");
      assert.ok(example && !routeExamples.has(example), "Each route needs its own example");
      routeExamples.add(example);
      await page.keyboard.press("Tab");
      assert.equal(await page.locator("#inquiry-name").evaluate((node) => node === document.activeElement), true);
    }
    console.log(`PASS ${viewport.width}px shared inquiry navigation: ${paths.length} pages, 4 active routes, header/footer and keyboard inquiry handoff`);
  }
} finally {
  await browser.close();
}
