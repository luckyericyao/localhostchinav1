import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright-core";
import axe from "axe-core";

const base = new URL(process.env.SITE_URL || "http://127.0.0.1:3000");
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(base.hostname), "Use a local preview only");
const auditDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date());
const artifacts = new URL(`../.codex-audit/editorial-pass-${auditDate}/`, import.meta.url);
mkdirSync(artifacts, { recursive: true });
const routes = ["shanxi", "shaolin", "huizhou", "shanghai"];
const observations = [];
const continuations = [];
const errors = [];
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true
});

async function context(options = {}) {
  const ctx = await browser.newContext(options);
  ctx.setDefaultTimeout(12_000);
  await ctx.addInitScript(() => { navigator.sendBeacon = () => true; });
  await ctx.route("**/*", (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.pathname === "/api/analytics" || url.pathname.startsWith("/_vercel/insights/")) {
      return route.fulfill({ status: 200, body: "{}" });
    }
    if (url.origin !== base.origin || !["GET", "HEAD"].includes(request.method())) return route.abort();
    return route.continue();
  });
  ctx.on("page", (page) => page.on("pageerror", (error) => errors.push(error.message)));
  return ctx;
}

async function visit(page, path) {
  const response = await page.goto(new URL(path, base).href, { waitUntil: "load" });
  assert.equal(response.status(), 200, path);
  await page.locator("main#main-content").waitFor();
  await page.evaluate(() => document.fonts.ready);
}

async function inspect(page, path) {
  assert.equal(await page.locator("main form").count(), 0, "An index must not repeat the intake form");
  assert.equal(await page.locator("header .nav-cta").count(), 0, "Discovery navigation should remain quiet");
  assert.equal(await page.locator("main > .discovery-conversation").count(), 1);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, path);
  if (path === "/china") {
    assert.deepEqual(await page.locator("[data-china-place]").evaluateAll((items) => items.map((item) => item.dataset.chinaPlace)), routes);
    assert.equal(await page.locator(".china-atlas .discovery-photo-credit").count(), 4);
    assert.ok(await page.locator(".china-atlas-place").first().innerText().then((text) => /flagship chapter/i.test(text)));
    assert.equal(await page.locator("main .localhost-intake-form").count(), 0);
    assert.ok(await page.evaluate(() => document.querySelector(".discovery-orientation").getBoundingClientRect().top >=
      document.querySelector(".china-atlas").getBoundingClientRect().bottom));
    for (const slug of routes) {
      assert.equal(await page.locator(`[data-china-place="${slug}"] a.text-link`).getAttribute("href"), `/china/${slug}`);
    }
    const inquiry = new URL(await page.locator('[data-track-source="china_final"]').getAttribute("href"), base);
    assert.equal(inquiry.searchParams.get("sourcePage"), "/china");
    assert.equal(inquiry.searchParams.get("route"), "china-general");
  } else {
    const cards = page.locator(".journey-comparison-card");
    assert.equal(await cards.count(), 4);
    assert.deepEqual(await cards.evaluateAll((items) => items.map((item) => item.getAttribute("href").split("/").at(-1))), routes);
    assert.deepEqual(await cards.evaluateAll((items) => items.map((item) => item.getAttribute("aria-label"))),
      ["View Shanxi", "View Shaolin", "View Huizhou", "View Shanghai"]);
    assert.equal(await cards.locator("dt").count(), 12, "Highlights, length/arrival and pace on each route");
    const credits = page.locator(".journey-photo-credits");
    assert.equal(await credits.locator(".discovery-photo-credit").count(), 4);
    assert.equal(await credits.locator("a[href^='https://']").count(), 8);
    assert.equal(await cards.locator(".journey-comparison-kicker").count(), 1);
    assert.equal(await cards.first().locator(".journey-comparison-kicker").textContent(), "Flagship");
    for (const card of await cards.all()) {
      const facts = await card.locator("dd").allTextContents();
      assert.equal(facts.length, 3);
      assert.match(facts[1], /^\d+–\d+ days · .+/);
      assert.ok(facts.every((fact) => fact.trim() && !fact.includes("To be shaped")));
    }
    const layout = await cards.evaluateAll((items) => ({
      allInView: items.every((item) => item.getBoundingClientRect().bottom <= innerHeight),
      firstVisible: items[0].getBoundingClientRect().top < innerHeight,
      usableFacts: items.every((item) => {
        const box = item.getBoundingClientRect();
        return box.height >= 44 && item.scrollWidth <= item.clientWidth &&
          [...item.querySelectorAll(".journey-comparison-meta dd")].every((fact) => {
            const bounds = fact.getBoundingClientRect();
            return bounds.width > 0 && bounds.height > 0 && bounds.right <= box.right + 1 &&
              bounds.bottom <= box.bottom + 1 && parseFloat(getComputedStyle(fact).fontSize) >= 13;
          });
      }),
      readable: items.every((item) => {
        for (let node = item; node; node = node.parentElement) {
          const style = getComputedStyle(node);
          if (Number(style.opacity) < 1 || style.filter !== "none") return false;
        }
        return true;
      })
    }));
    assert.equal(layout.readable, true, "Core comparison must never wait for a reveal effect");
    assert.equal(layout.usableFacts, true, "Every route must show complete, readable facts and a usable link");
    const { width, height } = page.viewportSize();
    assert.equal(layout.allInView, true, `Four routes must fit the opening ${width}x${height} viewport`);
    assert.equal(layout.firstVisible, true);
    assert.deepEqual(await page.locator(".journeys-future-list li").allTextContents(), ["Beijing", "Chengdu"]);
    assert.equal(await page.locator(".journeys-future-section a").count(), 0, "Future chapters must not compete as active routes");
  }
}

try {
  for (const viewport of [
    { width: 320, height: 568 }, { width: 360, height: 640 }, { width: 375, height: 667 },
    { width: 568, height: 320 }, { width: 667, height: 375 }, { width: 740, height: 360 },
    { width: 844, height: 390 }, { width: 915, height: 412 }, { width: 800, height: 600 },
    { width: 820, height: 820 }, { width: 1024, height: 600 }, { width: 1366, height: 640 }
  ]) {
    const narrow = await context({ viewport });
    const page = await narrow.newPage();
    await visit(page, "/journeys");
    await inspect(page, "/journeys");
    const cards = page.locator(".journey-comparison-card");
    await cards.locator("img").evaluateAll((images) => Promise.all(images.map((image) => image.decode())));
    if (viewport.width >= 1021) {
      const aligned = await cards.evaluateAll((items) => {
        const tops = items.map((card) => [...card.querySelectorAll("dt")].map((label) => label.getBoundingClientRect().top));
        return tops.every((row) => row.every((y, i) => Math.abs(y - tops[0][i]) < 1));
      });
      assert.ok(aligned, "Corresponding comparison rows must stay aligned when a description wraps");
    }
    await page.screenshot({ path: new URL(`after-journeys-${viewport.width}x${viewport.height}.png`, artifacts).pathname });
    await page.locator(".journey-photo-credits summary").press("Enter");
    assert.equal(await page.locator(".discovery-photo-credit:visible").count(), 4);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    if (viewport.width === 844) {
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
      const menu = page.locator(".discovery-menu summary");
      await menu.press("Enter");
      const panel = page.locator(".discovery-menu-panel");
      await panel.waitFor();
      assert.ok(await panel.evaluate((node) => {
        const box = node.getBoundingClientRect();
        return box.top >= node.closest("header").getBoundingClientRect().bottom - 1 && box.bottom <= innerHeight;
      }), "The landscape menu must stay below the header and within the screen");
      await page.keyboard.press("Escape");
      await panel.waitFor({ state: "hidden" });
      await cards.last().press("Enter");
      await page.waitForURL(new URL("/china/shanghai", base).href);
      assert.equal(await page.locator("h1").innerText(), "Shanghai");
    }
    if ([568, 820, 1024].includes(viewport.width)) {
      await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
      assert.ok(await cards.evaluateAll((items) =>
        document.documentElement.scrollWidth <= innerWidth &&
        items.every((item) => item.scrollWidth <= item.clientWidth + 1)
      ), "Enlarged text must fit each route without horizontal scrolling");
    }
    observations.push({ path: "/journeys", viewport, result: "pass" });
    await narrow.close();
    console.log(`PASS /journeys ${viewport.width}x${viewport.height}: four routes above the fold, keyboard credits, no horizontal overflow`);
  }

  for (const viewport of [
    { width: 375, height: 812 }, { width: 390, height: 844 },
    { width: 768, height: 1024 }, { width: 1280, height: 720 },
    { width: 1440, height: 900 }
  ]) {
    const ctx = await context({ viewport });
    const page = await ctx.newPage();
    for (const path of ["/china", "/journeys"]) {
      await visit(page, path);
      await inspect(page, path);
      for (const image of await page.locator("main img").all()) {
        await image.evaluate((element) => element.scrollIntoView({ block: "center", behavior: "instant" }));
        const handle = await image.elementHandle();
        await page.waitForFunction((element) => element.complete && element.naturalWidth > 0, handle);
        await handle.dispose();
      }
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
      await page.addScriptTag({ content: axe.source });
      const violations = await page.evaluate(async () => (await window.axe.run(document)).violations.map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target) })));
      assert.deepEqual(violations, [], `${path} ${viewport.width}: axe`);
      await page.screenshot({ path: new URL(`after-${path.slice(1)}-${viewport.width}.png`, artifacts).pathname });
      if ([390, 1440].includes(viewport.width)) await page.screenshot({ path: new URL(`after-${path.slice(1)}-full-${viewport.width}.png`, artifacts).pathname, fullPage: true });
      observations.push({ path, viewport, result: "pass" });
      console.log(`PASS ${path} ${viewport.width}px: clear page role, four chapters, no duplicate intake, loaded images, axe 0`);
    }
    await ctx.close();
  }

  for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 720 }]) {
    const ctx = await context({ viewport });
    const page = await ctx.newPage();
    for (const [index, slug] of routes.entries()) {
      const path = `/china/${slug}`;
      const next = routes[(index + 1) % routes.length];
      const nextPath = `/china/${next}`;
      await visit(page, path);
      const hero = page.locator(".chapter-opening-image");
      await hero.evaluate((image) => image.decode());
      assert.ok(await hero.evaluate((image) => image.naturalHeight >= image.clientHeight),
        `${path}: the portrait cover must have enough vertical pixels`);
      await page.waitForFunction((currentPath) => window.localhostDataLayer?.some((item) => item.event === "route_view" && item.path === currentPath), path);
      const links = page.locator(".chapter-continuation-link");
      assert.deepEqual(await links.evaluateAll((items) => items.map((item) => item.getAttribute("href").split("/").at(-1))), routes.filter((item) => item !== slug));
      assert.equal(await page.locator("main > section").count(), 6);
      const example = page.locator(".route-read-section");
      assert.equal(await example.count(), 1);
      const rhythm = await example.evaluate((section) => {
        const parts = Array.from(section.querySelectorAll("article"));
        return {
          height: section.getBoundingClientRect().height,
          labels: parts.map((part) => part.querySelector("h3").textContent),
          stacked: parts.every((part) => part.querySelector("p").getBoundingClientRect().top >= part.querySelector("h3").getBoundingClientRect().bottom),
          fits: [section, ...section.querySelectorAll("h2, h3, p")].every((item) => item.scrollWidth <= item.clientWidth + 1)
        };
      });
      assert.deepEqual(rhythm.labels, ["Morning", "Noon", "Afternoon", "Evening"], path);
      assert.ok(rhythm.fits, path + ": example day must fit without horizontal scrolling");
      if (viewport.width <= 390) {
        assert.ok(rhythm.stacked, path + ": time labels must leave the full line for the description");
        assert.ok(rhythm.height <= viewport.height, path + ": example day must fit a phone screen");
      }
      const support = page.locator(".route-decision-section + section[aria-labelledby='route-support-title']");
      assert.equal(await support.count(), 1, path);
      assert.ok(await support.locator("#route-support-title").isVisible(), path);
      assert.deepEqual(await support.locator("dt").allTextContents(), ["What to check first", "If plans change", "Before you confirm"], path);
      assert.ok(await support.evaluate((section) =>
        section.nextElementSibling?.matches(".final-section") &&
        section.getBoundingClientRect().height <= innerHeight &&
        [section, ...section.querySelectorAll("h2, p, dt, dd")].every((item) =>
          item.getBoundingClientRect().height > 0 && item.scrollWidth <= item.clientWidth + 1)
      ), path + ": keep host details visible together before the inquiry");
      assert.equal(await links.evaluateAll((items) => items.every((item) =>
        item.getBoundingClientRect().height >= 44 && [...item.children].every((text) => text.scrollWidth <= text.clientWidth))), true, "Continuation link targets and labels must fit");
      if (slug === "shanxi") {
        await page.locator(".chapter-continuation").evaluate((element) => element.scrollIntoView({ block: "center", behavior: "instant" }));
        await page.screenshot({ path: new URL(`chapter-continuation-${viewport.width}.png`, artifacts).pathname });
      }
      const link = page.locator(`.chapter-continuation-link[href="${nextPath}"]`);
      await link.focus();
      await page.keyboard.press("Enter");
      await page.waitForURL(new URL(nextPath, base).href);
      await page.waitForFunction((currentPath) => window.localhostDataLayer?.some((item) => item.event === "route_view" && item.path === currentPath), nextPath);
      const inquiryLinks = await page.locator('a[href^="/inquiry"]').evaluateAll((links) => links.map((link) => link.href));
      assert.equal(inquiryLinks.length, 4, "Menu, chapter, footer navigation, and footer contact");
      for (const href of inquiryLinks) {
        const query = new URL(href, base).searchParams;
        assert.equal(query.get("route"), next);
        assert.equal(query.get("sourcePage"), nextPath);
      }
      await page.locator('[data-track-source="route_final"]').click();
      await page.waitForURL("**/inquiry?**");
      await page.locator("#inquiry-name").waitFor();
      assert.equal(await page.evaluate(() => window.scrollY), 0,
        "Chapter handoff should open at the inquiry heading without scrolling past the footer");
      const query = new URL(page.url()).searchParams;
      assert.equal(query.get("route"), next);
      assert.equal(query.get("sourcePage"), nextPath);
      await page.waitForFunction(() => window.localhostDataLayer?.some((item) => item.event === "page_view" && item.path === "/inquiry"));
      const events = await page.evaluate(() => window.localhostDataLayer);
      const first = events.find((item) => item.event === "route_view" && item.path === path);
      const selected = events.find((item) => item.event === "route_select" && item.path === path);
      const opened = events.find((item) => item.event === "request_route" && item.path === nextPath);
      assert.match(first.sessionId, /^[a-f0-9-]{36}$/i);
      assert.equal(selected.route.toLowerCase(), next);
      assert.equal(selected.source, "route_page");
      assert.equal(selected.sessionId, first.sessionId);
      assert.equal(opened.sessionId, first.sessionId);
      assert.equal(events.some((item) => item.event === "inquiry_submit_attempt"), false);
      continuations.push({ from: slug, to: next, width: viewport.width, result: "pass" });
      console.log(`PASS ${viewport.width}px ${slug} -> ${next} -> inquiry: keyboard links, correct route context, anonymous session unchanged`);
    }
    await ctx.close();
  }

  for (const [width, height, javaScriptEnabled] of [[390, 844, true], [1280, 800, false]]) {
    const ctx = await context({ viewport: { width, height }, javaScriptEnabled });
    const page = await ctx.newPage();
    await visit(page, "/journeys");
    const overview = await page.locator(".journey-comparison-card").evaluateAll((cards) =>
      Object.fromEntries(cards.map((card) => [card.pathname, [...card.querySelectorAll("dd")].map((fact) => fact.textContent)]))
    );
    for (const slug of routes) {
      const path = "/china/" + slug;
      await visit(page, path);
      const fit = page.locator(".route-decision-section");
      const visible = fit.locator(":scope > .route-decision-shell > dl");
      assert.deepEqual(await visible.locator("dt").allTextContents(), ["Ideal Length", "Entry", "Pace", "Physical Demand"]);
      const [length, entry, pace, walking] = await visible.locator("dd").allTextContents();
      assert.deepEqual([length + " · " + entry, pace], overview[path].slice(1), path);
      assert.ok(walking.trim());
      assert.ok(await fit.evaluate((node) => node.getBoundingClientRect().height <= innerHeight), path + ": route fit exceeds one screen");
      assert.equal(await fit.getByRole("link", { name: "Compare the four routes" }).getAttribute("href"), "/journeys");
      assert.equal(await fit.locator('a[href^="/inquiry"]').count(), 0);
      assert.ok(await fit.locator("summary, a").evaluateAll((items) => items.every((item) => item.getBoundingClientRect().height >= 44)));
      const extra = fit.locator("details dl");
      assert.equal(await extra.isVisible(), false);
      await fit.locator("summary").press("Enter");
      assert.equal(await extra.isVisible(), true);
      assert.deepEqual(await extra.locator("dt").allTextContents(), ["Comfort", "Season", "Host Role", "Possible themes"]);
      assert.ok(await fit.evaluate((node) => node.scrollWidth <= node.clientWidth));
      await fit.locator("summary").press("Space");
      assert.equal(await extra.isVisible(), false);
      const link = fit.locator('[data-track-source="route_fit"]');
      const destination = await link.getAttribute("href");
      assert.ok(Object.hasOwn(overview, destination) && destination !== path);
      assert.equal((await link.getAttribute("data-track-route")).toLowerCase(), destination.split("/").at(-1));
      await link.press("Enter");
      await page.waitForURL(new URL(destination, base).href);
      await page.locator('[data-track-source="route_final"]').waitFor();
      const inquiry = new URL(await page.locator('[data-track-source="route_final"]').getAttribute("href"), base);
      assert.equal(inquiry.searchParams.get("route"), destination.split("/").at(-1));
      assert.equal(inquiry.searchParams.get("sourcePage"), destination);
      if (javaScriptEnabled) {
        await page.waitForFunction(() => document.activeElement?.id === "main-content");
        const selections = await page.evaluate(() => window.localhostDataLayer.filter((item) => item.event === "route_select"));
        assert.deepEqual(selections.map(({ path, source, route }) => [path, source, route.toLowerCase()]),
          [[path, "route_fit", destination.split("/").at(-1)]]);
      }
    }
    await ctx.close();
    console.log("PASS " + width + "px: all four route decisions match the comparison, expandable notes and keyboard alternatives preserve the next inquiry");
  }

  for (const options of [{ javaScriptEnabled: false }, { reducedMotion: "reduce" }]) {
    const ctx = await context({ ...options, viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    await visit(page, "/journeys");
    await inspect(page, "/journeys");
    await page.screenshot({ path: new URL(`after-routes-${options.javaScriptEnabled === false ? "nojs" : "reduced-motion"}.png`, artifacts).pathname });
    await page.locator('.journey-comparison-card[href="/china/shanxi"]').click();
    await page.waitForURL(new URL("/china/shanxi", base).href);
    assert.equal(await page.locator("h1").innerText(), "Shanxi");
    await page.locator('.chapter-continuation-link[href="/china/shaolin"]').click();
    await page.waitForURL(new URL("/china/shaolin", base).href);
    assert.equal(await page.locator("h1").innerText(), "Shaolin");
    await page.getByRole("navigation", { name: "Footer navigation" }).getByRole("link", { name: "Inquiry", exact: true }).click();
    await page.waitForURL("**/inquiry?**");
    const inquiry = new URL(page.url());
    assert.equal(inquiry.searchParams.get("route"), "shaolin");
    assert.equal(inquiry.searchParams.get("sourcePage"), "/china/shaolin");
    assert.equal(await page.locator(".context-card strong").innerText(), "Shaolin");
    if (options.javaScriptEnabled === false) {
      const accessibility = await ctx.newCDPSession(page);
      await visit(page, "/journeys");
      const { nodes } = await accessibility.send("Accessibility.getFullAXTree");
      const facts = await page.locator(".journey-comparison-card").evaluateAll((cards) =>
        cards.map((card) => ({
          name: card.getAttribute("aria-label"),
          description: [...card.querySelectorAll("dt, dd")]
            .map((element) => element.textContent.trim().replace(/\s+/g, " "))
            .join(" ")
        }))
      );
      for (const { name, description } of facts) {
        const link = nodes.find((node) => node.role?.value === "link" && node.name?.value === name);
        assert.equal(link?.description?.value, description, `${name} must expose its decision facts on focus`);
      }
      await accessibility.detach();
      console.log("PASS /journeys: four accessible link descriptions without JavaScript");
      for (const path of ["/china/private-routes", "/china/real-access"]) {
        await visit(page, path);
        const comparison = page.locator("main .final-section").getByRole("link", { name: /^Explore.*China Routes$/ });
        await comparison.focus();
        await page.keyboard.press("Enter");
        await page.waitForURL(new URL("/journeys", base).href);
        assert.equal(await page.locator(".journey-comparison-card").count(), 4);
        console.log(`PASS ${path} -> /journeys: reachable with keyboard and no JavaScript`);
      }
    }
    await ctx.close();
    console.log(`PASS comparison, chapter continuation, and footer inquiry with ${options.javaScriptEnabled === false ? "JavaScript disabled" : "reduced motion"}`);
  }
  assert.deepEqual(errors, []);
  writeFileSync(new URL("editorial-results.json", artifacts), JSON.stringify({ url: base.origin, testedAt: new Date().toISOString(), observations, continuations, browserErrors: errors }, null, 2));
} finally {
  await browser.close();
}
