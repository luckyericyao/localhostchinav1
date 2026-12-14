import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import axe from "axe-core";

const baseUrl = process.env.SITE_URL || "http://127.0.0.1:3118";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH ||
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true
});

async function checkIntakeFallback(mode, chapter = "shanxi", intent = "traveler") {
  const url = new URL("/inquiry", baseUrl);
  if (chapter) url.searchParams.set("route", chapter);
  url.searchParams.set("type", intent);
  url.searchParams.set("sourceLabel", "PRIVATE SOURCE LABEL");
  const context = await browser.newContext({
    javaScriptEnabled: mode !== "disabled",
    serviceWorkers: "block",
    viewport: { width: 390, height: 844 }
  });
  let releaseScripts;
  let opening = true;
  const scriptsReady = new Promise((resolve) => { releaseScripts = resolve; });
  const unexpectedRequests = [];
  try {
    await context.route("**/*", async (route) => {
      const request = route.request();
      const target = new URL(request.url());
      if (target.origin !== url.origin) return route.abort();
      if (target.pathname === "/api/analytics" || target.pathname.startsWith("/_vercel/")) {
        return route.fulfill({ status: 200, body: "{}" });
      }
      if (request.isNavigationRequest() || request.method() !== "GET") {
        if (opening && request.method() === "GET" && target.href === url.href) {
          opening = false;
        } else {
          unexpectedRequests.push(request.method());
          return route.abort();
        }
      }
      if (request.resourceType() === "script") {
        if (mode === "blocked") return route.abort();
        await scriptsReady;
      }
      return route.continue();
    });

    const page = await context.newPage();
    assert.equal((await page.goto(url.href, { waitUntil: "commit" })).status(), 200);
    const form = page.locator("main form");
    const submit = form.locator('button[type="submit"]');
    await form.waitFor({ state: "attached" });
    assert.equal(await form.evaluate((element) => element.inert), true);
    assert.equal(await form.getAttribute("method"), "post", "Never serialize a native form into a URL");
    assert.equal(await submit.isDisabled(), true);

    const contact = page.getByRole("link", { name: "Write to Localhost directly" });
    await form.waitFor({ state: "hidden" });
    if (mode !== "delayed") await page.waitForLoadState("load");
    await page.goto(`${url.href}#private-route`, { waitUntil: "commit" });
    assert.equal(await page.evaluate(() => document.activeElement?.id), "private-route");
    await page.keyboard.press("Tab");
    assert.ok(await contact.evaluate((link) => link === document.activeElement &&
      Boolean(link.closest("#private-route"))), "The intake anchor must lead to the email link by keyboard");
    const mail = new URL(await contact.getAttribute("href"));
    assert.equal(mail.protocol, "mailto:");
    assert.match(mail.pathname, /^[^\s@]+@[^\s@]+\.[^\s@]+$/);
    const interest = intent === "traveler" ? { shanxi: "Shanxi", beijing: "Beijing (in development)" }[chapter] : undefined;
    const subject = interest ? `Localhost inquiry: ${interest}` : {
      traveler: "Localhost inquiry", host: "Localhost host inquiry", partner: "Localhost partnership inquiry"
    }[intent];
    assert.deepEqual([...mail.searchParams], [["subject", subject]], "Only an allowlisted email subject, never body or source parameters");
    const emailButton = await contact.boundingBox();
    assert.ok(emailButton && emailButton.y >= 0 && emailButton.y + emailButton.height <= 844 && emailButton.height >= 44);
    if (interest) assert.equal(await page.locator(".inquiry-email-fallback").getByText(`Route interest: ${interest}.`, { exact: true }).isVisible(), true);
    else assert.equal(await page.locator(".inquiry-email-fallback").getByText(/^Route interest:/).count(), 0);
    assert.equal(await page.locator(".inquiry-email-fallback").getByText(
      "Do not include passport, payment, medical, or identity documents.", { exact: true }).isVisible(), true);

    if (mode === "delayed") {
      const initialHeight = await form.evaluate((element) => element.parentElement.getBoundingClientRect().height);
      releaseScripts();
      await page.locator("main form:not([inert])").waitFor({ state: "attached" });
      assert.equal(await contact.evaluate((link) => link === document.activeElement), true,
        "Hydration must not remove a focused email link");
      assert.equal(await form.isVisible(), false, "Do not overlap the focused fallback");
      await page.keyboard.press("Tab");
      await form.waitFor({ state: "visible" });
      assert.equal(await contact.isVisible(), false);
      assert.equal(await form.evaluate((element) => element.parentElement.getBoundingClientRect().height), initialHeight,
        "Restoring the form must preserve the layout height");
      assert.equal(await page.locator("#inquiry-email").isEditable(), true);
    }
    assert.deepEqual(unexpectedRequests, []);
    assert.equal(page.url(), `${url.href}#private-route`);
    console.log(`PASS ${mode} scripts: inbox link, privacy reminder, keyboard and no native submission`);
  } finally {
    releaseScripts();
    await context.close();
  }
}

try {
  await checkIntakeFallback("disabled");
  await checkIntakeFallback("disabled", "beijing");
  await checkIntakeFallback("disabled", "unknown\r\nBcc: private@example.test");
  await checkIntakeFallback("disabled", "shaolin", "host");
  await checkIntakeFallback("disabled", "beijing", "partner");
  await checkIntakeFallback("blocked");
  await checkIntakeFallback("delayed");
  for (const viewport of [
    { width: 320, height: 568 },
    { width: 360, height: 800 },
    { width: 375, height: 667 },
    { width: 390, height: 844 },
    { width: 375, height: 812 },
    { width: 768, height: 1024 },
    { width: 1024, height: 768 },
    { width: 1280, height: 720 },
    { width: 1440, height: 900 }
  ]) {
    const page = await browser.newPage({ viewport });
    // Audit interactions must not inflate the real inquiry funnel.
    await page.route("**/api/analytics", (route) =>
      route.fulfill({ status: 200, body: "{}" })
    );
    await page.route("**/_vercel/insights/**", (route) =>
      route.fulfill({ status: 200, body: "" })
    );

    const entries = ["/inquiry", "/inquiry?route=shanxi&type=traveler", "/inquiry?route=beijing&type=traveler"];
    if ([320, 375, 390].includes(viewport.width)) entries.push("/inquiry?type=host", "/inquiry?type=partner");

    for (const path of entries) {
      const activeRoute = path.includes("route=shanxi");
      const futureRoute = path.includes("route=beijing");
      const nonTravelerRole = {
        host: "Host", partner: "Partner"
      }[new URL(path, baseUrl).searchParams.get("type")];
      const response = await page.goto(`${baseUrl}${path}`, { waitUntil: "load" });
      assert.equal(response.status(), 200, path);
      assert.equal(await page.locator("h1").innerText(),
        activeRoute ? "Your private China route." : "Begin a private conversation.");
      await page.locator("#inquiry-name").waitFor();
      await page.evaluate(() => document.fonts.ready);
      const layout = await page.evaluate(() => ({
        rolesBottom: document.querySelector(".role-tabs")?.getBoundingClientRect().bottom,
        nameTop: document.querySelector("#inquiry-name").getBoundingClientRect().top,
        submitBottom: document.querySelector("button[type=submit]")
          .getBoundingClientRect().bottom + window.scrollY,
        noteBottom: document.querySelector("#inquiry-short-note")
          .getBoundingClientRect().bottom + window.scrollY,
        requiredFields: [...document.querySelectorAll("form[data-inquiry-form] [required]")].map((field) => ({
          id: field.id,
          bottom: field.getBoundingClientRect().bottom + window.scrollY
        })),
        warningBeforeNote: document.querySelector("#short-note-privacy").getBoundingClientRect().bottom <=
          document.querySelector("#inquiry-short-note").getBoundingClientRect().top,
        limit: window.innerHeight * 1.5,
        overflow: document.documentElement.scrollWidth > window.innerWidth,
        identityStacked: document.querySelector("#inquiry-email").getBoundingClientRect().top >
          document.querySelector("#inquiry-name").getBoundingClientRect().top,
        minimumControl: Math.min(...[...document.querySelectorAll(
          "#inquiry-name, #inquiry-email, #inquiry-short-note, .role-tab, button[type=submit]"
        )].map((element) => element.getBoundingClientRect().height)),
        representativeTarget: document.querySelector(".representative-toggle")?.getBoundingClientRect().height,
        formBox: document.querySelector(".localhost-intake-form").getBoundingClientRect().toJSON(),
        copyBox: document.querySelector(".inquiry-copy:not(.inquiry-email-fallback)").getBoundingClientRect().toJSON()
      }));
      assert.equal(layout.overflow, false, `${path}: horizontal overflow`);
      assert.ok(layout.minimumControl >= 44, "A primary field or action is below 44px");
      if (!nonTravelerRole) {
        assert.ok(layout.representativeTarget >= 44, "Representative target below 44px");
        const firstBlockBottom = viewport.width === 320 || futureRoute ? layout.noteBottom : layout.submitBottom;
        assert.ok(firstBlockBottom <= layout.limit,
          `${path} at ${viewport.width}x${viewport.height}: first block ${firstBlockBottom} > ${layout.limit}`);
      }
      assert.deepEqual(layout.requiredFields.map(({ id }) => id), [
        "inquiry-name", "inquiry-email", "inquiry-short-note"
      ], `${path}: the short inquiry has only three required fields`);
      for (const { id, bottom } of layout.requiredFields) {
        assert.ok(bottom <= layout.limit,
          `${path} at ${viewport.width}x${viewport.height}: ${id} ends at ${bottom}, beyond ${layout.limit}`);
      }
      assert.equal(layout.identityStacked, viewport.width === 320);
      if (viewport.width <= 1080) {
        assert.ok(layout.formBox.bottom <= layout.copyBox.top, "Single-column guidance must follow the form");
      } else {
        assert.ok(layout.copyBox.right <= layout.formBox.left && Math.abs(layout.copyBox.top - layout.formBox.top) < 1,
          "Desktop guidance and form must remain side by side");
      }
      assert.equal(await page.locator(".role-tabs").count(), activeRoute ? 0 : 1,
        "A preselected route should not display an unusable role switcher");
      if (!activeRoute) {
        assert.ok(layout.rolesBottom <= layout.nameTop && layout.rolesBottom <= viewport.height,
          `${path} at ${viewport.width}px: choose a role before entering contact details`);
        await page.locator("#private-route").focus();
        for (const button of await page.locator(".role-tab").all()) {
          await page.keyboard.press("Tab");
          assert.ok(await button.evaluate((element) => element === document.activeElement),
            "Keyboard order must match the visible role choices");
        }
        await page.keyboard.press("Tab");
        assert.ok(await page.locator("#inquiry-name").evaluate((element) => element === document.activeElement),
          "Contact details follow role selection");
      }
      if (viewport.width === 390 && !futureRoute) {
        assert.ok(layout.submitBottom <= viewport.height,
          `${path}: the short submit action ends at ${layout.submitBottom}px, below the first screen`);
      }
      const privacy = page.locator(".privacy-boundary--standalone");
      assert.equal(await privacy.isVisible(), true, "Privacy reminder hidden");
      assert.equal(await page.locator(".privacy-boundary").count(), 1, "Duplicate privacy reminders");
      const warning = page.getByText("Do not include passport, payment, medical, or identity documents.", { exact: true })
        .and(page.locator(":visible"));
      assert.equal(await warning.count(), 1, "One sensitive-information warning for the short note");
      assert.equal(await warning.isVisible(), true);
      assert.equal(layout.warningBeforeNote, true, "The warning must be visible before visitors enter their note");
      const descriptions = await page.locator("#inquiry-short-note").getAttribute("aria-describedby");
      assert.equal(descriptions.split(/\s+/)[0], await warning.getAttribute("id"), "Assistive technology must receive the warning first");

      const representative = page.getByRole("checkbox", {
        name: "I am arranging this on behalf of a traveler"
      });
      if (nonTravelerRole) {
        assert.equal(await page.getByRole("button", { name: nonTravelerRole, exact: true, pressed: true }).count(), 1);
        assert.equal(await representative.count(), 0);
        console.log(`PASS ${viewport.width}x${viewport.height} ${path}: role selected, required fields within 1.5 screens, privacy warning first`);
        continue;
      }
      await representative.focus();
      await page.keyboard.press("Space");
      assert.equal(await representative.isChecked(), true);
      await page.locator('select[name="inquiryMadeBy"]').selectOption("Family office");
      const toggle = page.locator(".optional-toggle");
      const panel = page.locator(".optional-details");
      const panelId = await toggle.getAttribute("aria-controls");
      assert.ok(panelId);
      assert.equal(await panel.getAttribute("id"), panelId);
      assert.equal(await panel.isVisible(), false);
      assert.equal(await panel.locator("input,textarea,select,button").count(), 0);
      await toggle.press("Enter");
      await panel.waitFor({ state: "visible" });
      assert.equal(await toggle.getAttribute("aria-expanded"), "true");
      assert.equal(await panel.getAttribute("id"), panelId);
      assert.equal(await page.locator('select[name="inquiryMadeBy"]').count(), 1);
      assert.equal(await page.locator('input[name="travelerOrPrincipal"]').count(), 1);
      const submitButtons = page.locator('button[type="submit"]');
      assert.equal(await submitButtons.count(), 2, "One short-review action and one detail-review action");
      await submitButtons.first().focus();
      await page.keyboard.press("Tab");
      assert.equal(await page.getByRole("button", { name: "Hide route details" })
        .evaluate((element) => document.activeElement === element), true,
      "Short-review action must precede optional details in keyboard order");
      await page.locator('input[name="replyDetails"]').focus();
      await page.keyboard.press("Tab");
      assert.equal(await submitButtons.last().evaluate((element) => document.activeElement === element), true,
        "Last optional field must lead to the adjacent submit action");
      assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior), "auto",
        "Keyboard focus in the inquiry must not start a smooth scroll");
      await page.waitForFunction(() => {
        const rect = document.activeElement.getBoundingClientRect();
        return rect.top >= -1 && rect.bottom <= window.innerHeight + 1;
      }, undefined, { timeout: 1500 });
      assert.ok(await submitButtons.last().evaluate((element) => element.getBoundingClientRect().height >= 44));
      assert.ok((await page.locator('select[name="routeInterest"]').innerText()).includes("Beijing — future route"));
      await page.addScriptTag({ content: axe.source });
      const violations = await page.evaluate(async () =>
        (await window.axe.run(document)).violations.map(({ id, impact, nodes }) => ({
          id, impact, nodes: nodes.map(({ target, failureSummary }) => ({ target, failureSummary }))
        }))
      );
      assert.deepEqual(violations, [], `${path}: expanded form accessibility`);
      await toggle.press("Enter");
      await panel.waitFor({ state: "hidden" });
      assert.equal(await toggle.getAttribute("aria-expanded"), "false");
      assert.equal(await panel.getAttribute("id"), panelId);
      assert.equal(await panel.locator("input,textarea,select,button").count(), 0);
      await representative.uncheck();
      assert.equal(await page.locator('select[name="inquiryMadeBy"]').count(), 0);
      assert.equal(await page.locator('input[name="travelerOrPrincipal"]').count(), 0);
      await representative.check();
      assert.equal(await page.locator('select[name="inquiryMadeBy"]').inputValue(), "Family office");
      console.log(`PASS ${viewport.width}px ${path}: submit ${Math.round(layout.submitBottom)}px, keyboard, single representative fields, axe 0`);
    }
    await page.close();
  }
} finally {
  await browser.close();
}
