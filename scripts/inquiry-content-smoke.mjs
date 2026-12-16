import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright-core";
import axe from "axe-core";

const baseUrl = process.env.SITE_URL || "http://127.0.0.1:3118";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true
});

async function isolatedPage(viewport, path = "/inquiry", { blockAnalytics = false, fill = true } = {}) {
  const context = await browser.newContext({ viewport });
  await context.addInitScript(blocked => {
    window.__analyticsTransportFailures = [];
    function deny(transport) {
      window.__analyticsTransportFailures.push(transport);
      throw new DOMException("Analytics disabled for this check", "SecurityError");
    }
    navigator.sendBeacon = (url) => {
      if (blocked && url === "/api/analytics") deny("beacon");
      return true;
    };
    if (blocked) {
      const realFetch = window.fetch.bind(window);
      window.fetch = (request, options) => {
        if (request === "/api/analytics") deny("fetch");
        return realFetch(request, options);
      };
    }
  }, blockAnalytics);
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  const submissions = [];
  await page.route("**/api/analytics", (route) => route.fulfill({ status: 200, body: "{}" }));
  await page.route("**/_vercel/insights/**", (route) => route.fulfill({ status: 200, body: "" }));
  await page.route("**/inquiry**", (route) => {
    if (route.request().method() !== "POST") return route.continue();
    assert.ok(route.request().headers()["next-action"]);
    submissions.push(JSON.parse(route.request().postData())[0]);
    return route.fulfill({ status: 200, contentType: "text/x-component",
      body: `0:${JSON.stringify({ a: { ok: true, delivery: "email", inquiryId: "LH-TEST-CONTENT", message: "Synthetic inquiry received." }, f: "" })}\n`
    });
  });
  const response = await page.goto(`${baseUrl}${path}`, { waitUntil: "load" });
  assert.equal(response.status(), 200);
  await page.locator("form[data-inquiry-form]:not([inert])").waitFor();
  if (fill) {
    await page.locator("#inquiry-name").fill("PRIVATE CONTENT TEST");
    await page.locator("#inquiry-email").fill("private-content@example.test");
    await page.locator("#inquiry-short-note").fill("PRIVATE CONTENT INTENT");
  }
  return { context, page, pageErrors, submissions };
}

async function expectFieldError(page, field, value, message) {
  await page.locator('button[type="submit"]').first().click();
  await page.getByRole("alert").filter({ hasText: message }).waitFor();
  assert.equal(await field.inputValue(), value, "Original text was shortened");
  assert.equal(await field.getAttribute("aria-invalid"), "true");
  await page.waitForFunction((name) => document.activeElement?.getAttribute("name") === name,
    await field.getAttribute("name"), { timeout: 1500 });
  assert.equal(await field.evaluate((element) => document.activeElement === element), true);
  assert.equal(await field.evaluate((element) => element.parentElement.contains(document.getElementById("inquiry-error"))), true,
    "Error must appear next to the field");
  assert.equal(await page.locator("#inquiry-error").count(), 1);
}

async function boundaryCase(viewport) {
  const { context, page, submissions } = await isolatedPage(viewport);
  try {
    const note = page.locator("#inquiry-short-note");
    const limitHint = page.locator('#short-note-hint [aria-live="polite"]');
    assert.equal(await limitHint.innerText(), "1,200 characters max.");
    assert.equal(await note.getAttribute("aria-labelledby"), "short-note-label");
    const longNote = "I would like timber temples, regional food, and time to ask questions. ".repeat(18);
    assert.ok(longNote.trim().length > 1200);
    await note.fill(longNote);
    assert.equal(await note.inputValue(), longNote);
    assert.equal(await limitHint.innerText(), "Over the 1,200-character limit.");
    assert.equal(await note.getAttribute("aria-invalid"), "false", "Guidance must not mark a draft as a failed submission");
    await expectFieldError(page, note, longNote, "1,200 characters");
    assert.equal(submissions.length, 0);
    if (process.env.SCREENSHOT_DIR) {
      const directory = resolve(process.env.SCREENSHOT_DIR);
      await mkdir(directory, { recursive: true });
      await page.locator("#inquiry-error").scrollIntoViewIfNeeded();
      await page.screenshot({ path: resolve(directory, `inquiry-validation-${viewport.width}.png`) });
    }
    const exactNote = "N".repeat(1199) + "Z";
    await note.fill(`  ${exactNote}  `);
    assert.equal(await limitHint.innerText(), "1,200 characters max.");
    const name = page.locator("#inquiry-name");
    const longName = "N".repeat(121);
    await name.fill(longName);
    await expectFieldError(page, name, longName, "120 characters");
    assert.equal(submissions.length, 0);
    await name.fill("PRIVATE CONTENT TEST");
    const email = page.locator("#inquiry-email");
    const longEmail = `${"e".repeat(242)}@example.test`;
    assert.equal(longEmail.length, 255);
    await email.fill(longEmail);
    await expectFieldError(page, email, longEmail, "254 characters");
    assert.equal(submissions.length, 0);
    await email.fill("private-content@example.test");

    await page.getByRole("button", { name: "Add route details — optional" }).click();
    await page.locator('input[name="timing"]').waitFor();
    assert.equal(await page.getByRole("textbox", { name: /^when are you considering china\?$/i }).count(), 1);
    assert.equal(await page.getByRole("textbox", { name: /^important arrangements$/i }).count(), 1);
    const accessibility = await context.newCDPSession(page);
    const { nodes } = await accessibility.send("Accessibility.getFullAXTree");
    const timing = nodes.find((node) => node.role?.value === "textbox" &&
      /^when are you considering china\?$/i.test(node.name?.value));
    const arrangements = nodes.find((node) => node.role?.value === "textbox" &&
      /^important arrangements$/i.test(node.name?.value));
    assert.match(timing?.description?.value ?? "", /A month, season, or rough window is fine\./);
    assert.match(arrangements?.description?.value ?? "", /Do not share diagnoses, identity documents, or payment details\./);
    await accessibility.detach();
    assert.doesNotMatch(await page.locator('input[name="timing"]').getAttribute("placeholder"), /\b20\d{2}\b/);
    const food = page.locator('textarea[name="foodPreferences"]');
    const longFood = "D".repeat(801);
    await food.fill(longFood);
    await page.getByRole("button", { name: "Hide route details" }).click();
    await expectFieldError(page, food, longFood, "800 characters");
    assert.match(await food.evaluate((element) => element.getAttribute("aria-describedby").split(" ")
      .map((id) => document.getElementById(id)?.textContent).join(" ")),
    /Tell us what you love, avoid, or cannot eat\..+800 characters/);
    assert.equal(submissions.length, 0);
    assert.equal(await page.getByRole("button", { name: "Hide route details" }).getAttribute("aria-expanded"), "true");
    await page.getByRole("button", { name: "Hide route details" }).click();
    assert.equal(await page.locator("#inquiry-error").isVisible(), true, "Folded error must remain visible");
    assert.equal(await page.locator("#inquiry-error").count(), 1);
    await expectFieldError(page, food, longFood, "800 characters");
    assert.equal(submissions.length, 0);
    await page.addScriptTag({ content: axe.source });
    assert.deepEqual(await page.evaluate(async () =>
      (await window.axe.run(document)).violations.map(({ id, nodes }) => ({
        id, nodes: nodes.map(({ target, failureSummary }) => ({ target, failureSummary }))
      }))
    ), []);
    const exactFood = "D".repeat(799) + "Z";
    await food.fill(exactFood);
    assert.equal(await page.locator("#inquiry-error").count(), 0);
    assert.equal(await food.getAttribute("aria-invalid"), "false");
    await page.locator('button[type="submit"]').last().click();
    await page.getByText("Synthetic inquiry received.", { exact: true }).waitFor();
    assert.equal(submissions.length, 1);
    assert.ok(Number.isFinite(submissions[0].formElapsedMs) && submissions[0].formElapsedMs >= 0);
    assert.equal(submissions[0].startedAt, undefined, "Do not send the browser's absolute clock");
    assert.equal(submissions[0].shortNote, exactNote);
    assert.equal(submissions[0].optionalDetails.foodPreferences, exactFood);
    const events = await page.evaluate(() => window.localhostDataLayer || []);
    assert.equal(JSON.stringify(events).includes("PRIVATE CONTENT TEST"), false);
    assert.equal(JSON.stringify(events).includes("private-content@example.test"), false);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), false);
    console.log(`PASS ${viewport.width}px content limits: original text, inline errors, focus, folded-detail recovery, exact-limit payload, axe 0`);
  } finally {
    await context.close();
  }
}

async function roleCase(viewport, role) {
  const { context, page, submissions } = await isolatedPage(viewport);
  try {
    await page.getByRole("button", { name: "Add route details — optional" }).click();
    const food = "PRIVATE TRAVELER FOOD " + "D".repeat(801);
    await page.locator('textarea[name="foodPreferences"]').fill(food);
    await page.locator('textarea[name="sensitiveNotes"]').fill("PRIVATE TRAVELER CONSTRAINT");
    await page.getByRole("button", { name: role === "host" ? "Host" : "Partner", exact: true }).click();
    assert.equal(await page.locator("h1").innerText(), "Begin a private conversation.");
    const scope = role === "host" ? "host" : "partnership";
    const toggle = page.getByRole("button", { name: `Hide ${scope} details` });
    assert.equal(await toggle.getAttribute("aria-expanded"), "true");
    await toggle.click();
    await page.getByRole("button", { name: `Add ${scope} details — optional` }).click();
    const note = page.locator("#inquiry-short-note");
    assert.equal(await note.inputValue(), "", "A new role must not inherit a traveler note");
    const roleNote = `PRIVATE ${role.toUpperCase()} APPLICATION`;
    await note.fill(roleNote);
    if (role === "host") {
      await page.locator('textarea[name="knowledgeAreas"]').fill("Timber architecture");
    } else {
      await page.locator('input[name="organization"]').fill("Synthetic partner");
    }
    await page.locator('button[type="submit"]').first().click();
    await page.getByText("Synthetic inquiry received.", { exact: true }).waitFor();
    assert.equal(submissions.length, 1);
    assert.equal(submissions[0].intentType, role);
    assert.equal(submissions[0].shortNote, roleNote);
    assert.equal(submissions[0].optionalDetails.foodPreferences, undefined);
    assert.equal(submissions[0].optionalDetails.sensitiveNotes, undefined);
    assert.equal(submissions[0].optionalDetails[role === "host" ? "knowledgeAreas" : "organization"],
      role === "host" ? "Timber architecture" : "Synthetic partner");
    await page.getByRole("button", { name: "Traveler", exact: true }).click();
    assert.equal(await page.getByRole("button", { name: "Hide route details" }).getAttribute("aria-expanded"), "true");
    assert.equal(await note.inputValue(), "PRIVATE CONTENT INTENT");
    assert.equal(await page.locator('textarea[name="foodPreferences"]').inputValue(), food,
      "Switching roles must not erase cached text");
    assert.equal(await page.locator('textarea[name="sensitiveNotes"]').inputValue(), "PRIVATE TRAVELER CONSTRAINT");
    console.log(`PASS ${viewport.width}px ${role} handoff: hidden traveler details excluded, original text retained on return`);
  } finally {
    await context.close();
  }
}

async function roleDraftCase(viewport) {
  const { context, page, submissions } = await isolatedPage(viewport);
  try {
    const note = page.locator("#inquiry-short-note");
    const hostStyle = page.locator('input[name="hostStyle"]');
    const city = page.locator('input[name="cityRegion"]');
    const reply = page.locator('select[name="preferredReply"]');
    const representative = page.getByRole("checkbox", { name: "I am arranging this on behalf of a traveler" });
    const choose = (role) => page.getByRole("button", { name: role, exact: true }).click();
    await representative.check();
    await page.locator('input[name="travelerOrPrincipal"]').fill("PRIVATE PRINCIPAL FIXTURE");
    await page.getByRole("button", { name: "Add route details — optional" }).click();
    await reply.selectOption("Signal");
    await hostStyle.evaluate((element) => { element.value = "PRIVATE TRAVELER PREFERENCE"; });
    await note.evaluate((element) => { element.value = "PRIVATE BROWSER TRAVELER INTENT"; });
    const email = page.locator("#inquiry-email");
    await email.evaluate((element) => { element.value = "Private-Content@Example.Test"; });

    await choose("Host");
    assert.equal(await note.inputValue(), "", "A traveler note must not become a host application");
    assert.equal(await hostStyle.inputValue(), "", "Identical field keys must not share role-specific text");
    assert.equal(await email.inputValue(), "Private-Content@Example.Test", "Shared browser-filled identity must survive a role switch");
    await note.fill("PRIVATE HOST INTENT");
    await hostStyle.fill("PRIVATE HOST STYLE");
    await city.fill("PRIVATE HOST CITY");
    await choose("Partner");
    assert.equal(await note.inputValue(), "");
    assert.equal(await city.inputValue(), "");
    await note.fill("PRIVATE PARTNER INTENT");
    await city.fill("PRIVATE PARTNER CITY");
    await page.locator('input[name="organization"]').fill("PRIVATE PARTNER ORGANIZATION");

    await choose("Traveler");
    assert.equal(await note.inputValue(), "PRIVATE BROWSER TRAVELER INTENT");
    assert.equal(await hostStyle.inputValue(), "PRIVATE TRAVELER PREFERENCE");
    assert.equal(await representative.isChecked(), true);
    assert.equal(await page.locator('input[name="travelerOrPrincipal"]').inputValue(), "PRIVATE PRINCIPAL FIXTURE");
    assert.equal(await reply.inputValue(), "Signal");
    await page.locator('button[type="submit"]').first().click();
    await page.getByText("Synthetic inquiry received.", { exact: true }).waitFor();

    await choose("Host");
    assert.equal(await note.inputValue(), "PRIVATE HOST INTENT");
    assert.equal(await hostStyle.inputValue(), "PRIVATE HOST STYLE");
    assert.equal(await city.inputValue(), "PRIVATE HOST CITY");
    assert.equal(await reply.inputValue(), "Signal");
    await page.locator('button[type="submit"]').first().click();
    await page.getByText("Synthetic inquiry received.", { exact: true }).waitFor();

    await choose("Partner");
    assert.equal(await note.inputValue(), "PRIVATE PARTNER INTENT");
    assert.equal(await city.inputValue(), "PRIVATE PARTNER CITY");
    assert.equal(await reply.inputValue(), "Signal");
    await page.locator('button[type="submit"]').first().click();
    await page.getByText("Synthetic inquiry received.", { exact: true }).waitFor();

    assert.deepEqual(submissions.map(({ intentType, shortNote, optionalDetails }) => ({ intentType, shortNote, optionalDetails })), [
      { intentType: "traveler", shortNote: "PRIVATE BROWSER TRAVELER INTENT", optionalDetails: {
        inquiryMadeBy: "Trusted representative", travelerOrPrincipal: "PRIVATE PRINCIPAL FIXTURE",
        hostStyle: "PRIVATE TRAVELER PREFERENCE", preferredReply: "Signal"
      } },
      { intentType: "host", shortNote: "PRIVATE HOST INTENT", optionalDetails: {
        hostStyle: "PRIVATE HOST STYLE", cityRegion: "PRIVATE HOST CITY", preferredReply: "Signal"
      } },
      { intentType: "partner", shortNote: "PRIVATE PARTNER INTENT", optionalDetails: {
        cityRegion: "PRIVATE PARTNER CITY", organization: "PRIVATE PARTNER ORGANIZATION", preferredReply: "Signal"
      } }
    ]);
    assert.ok(submissions.every(({ name, email }) => name === "PRIVATE CONTENT TEST" && email === "private-content@example.test"));
    const nonces = submissions.map((item) => item.retry.nonce);
    assert.equal(new Set(nonces).size, 3);
    await choose("Traveler");
    await email.fill("private-content@example.test");
    await page.locator('button[type="submit"]').first().click();
    await page.getByText("Synthetic inquiry received.", { exact: true }).waitFor();
    assert.deepEqual(submissions[3].retry, submissions[0].retry);
    const storageAndTelemetry = await page.evaluate(() => JSON.stringify({ local: localStorage, session: sessionStorage, events: window.localhostDataLayer }));
    for (const nonce of nonces) assert.ok(!storageAndTelemetry.includes(nonce));
    for (const fixture of ["PRIVATE PRINCIPAL FIXTURE", "PRIVATE BROWSER TRAVELER INTENT", "PRIVATE TRAVELER PREFERENCE", "PRIVATE HOST INTENT", "PRIVATE HOST CITY", "PRIVATE PARTNER INTENT", "PRIVATE PARTNER ORGANIZATION"]) {
      assert.ok(!storageAndTelemetry.includes(fixture));
    }
    console.log(`PASS ${viewport.width}px role drafts: notes, overlapping fields and representation isolated; contact shared; exact payloads`);
  } finally {
    await context.close();
  }
}

async function representationCase(viewport) {
  const { context, page, submissions } = await isolatedPage(viewport);
  try {
    const representative = page.getByRole("checkbox", { name: /arranging this on behalf of a traveler/ });
    const who = page.locator('[name="inquiryMadeBy"]');
    const principal = page.locator('[name="travelerOrPrincipal"]');
    const submit = page.locator('button[type="submit"]').first();
    await page.getByRole("button", { name: "Add route details — optional" }).click();
    await page.locator('[name="preferredReply"]').selectOption("Signal");
    assert.equal(await who.count(), 0);
    assert.equal(await principal.count(), 0);
    await representative.check();
    assert.equal(await who.inputValue(), "Trusted representative");
    assert.equal(await who.locator('option[value="Traveler directly"]').count(), 0);
    await who.selectOption("Family office");
    await principal.evaluate((element) => { element.value = "PRIVATE REPRESENTATIVE DRAFT"; });
    await representative.uncheck();
    assert.equal(await who.count(), 0);
    assert.equal(await principal.count(), 0);
    await submit.click();
    await page.getByText("Synthetic inquiry received.", { exact: true }).waitFor();
    assert.deepEqual(submissions[0].optionalDetails, { preferredReply: "Signal" });
    await representative.check();
    assert.equal(await who.inputValue(), "Family office");
    assert.equal(await principal.inputValue(), "PRIVATE REPRESENTATIVE DRAFT");
    await submit.click();
    await page.getByText("Synthetic inquiry received.", { exact: true }).waitFor();
    assert.notEqual(submissions[1].retry.nonce, submissions[0].retry.nonce);
    assert.deepEqual(submissions[1].optionalDetails, {
      preferredReply: "Signal", inquiryMadeBy: "Family office", travelerOrPrincipal: "PRIVATE REPRESENTATIVE DRAFT"
    });
    const trail = await page.evaluate(() => ({
      events: window.localhostDataLayer,
      local: JSON.stringify(localStorage),
      session: JSON.stringify(sessionStorage)
    }));
    assert.equal(trail.events.filter(({ event }) => event === "representative_path_start").length, 1);
    assert.doesNotMatch(JSON.stringify(trail), /PRIVATE REPRESENTATIVE DRAFT/);
    console.log(`PASS ${viewport.width}px representation: draft restored, unchecked data excluded from submission`);
  } finally {
    await context.close();
  }
}

async function foldedBrowserDetailCase(viewport) {
  const { context, page, submissions } = await isolatedPage(viewport);
  try {
    await page.getByRole("button", { name: "Add route details — optional" }).click();
    const timing = page.locator('input[name="timing"]');
    await timing.evaluate((element) => { element.value = "Next spring"; });
    await page.getByRole("button", { name: "Hide route details" }).click();
    assert.equal(await timing.count(), 0);
    await page.locator('button[type="submit"]').first().click();
    await page.getByText("Synthetic inquiry received.", { exact: true }).waitFor();
    assert.equal(submissions[0].optionalDetails.timing, "Next spring");
    await page.getByRole("button", { name: "Add route details — optional" }).click();
    assert.equal(await timing.inputValue(), "Next spring");
    console.log(`PASS ${viewport.width}px browser-filled optional value retained when folded and submitted`);
  } finally {
    await context.close();
  }
}

async function routeRoleEntryCase(path, role) {
  const { context, page, submissions } = await isolatedPage({ width: 390, height: 844 }, path);
  try {
    const form = page.locator("form[data-inquiry-form]");
    const roles = form.locator(".role-tabs");
    const expectedRole = role.charAt(0).toUpperCase() + role.slice(1);
    const roleButton = roles.getByRole("button", { name: expectedRole, exact: true });
    if (path.includes("type=traveler")) {
      assert.equal(await form.getAttribute("data-track-route"), "china-general");
      await roleButton.click();
      await page.locator("#inquiry-short-note").fill("PRIVATE NON-TRAVELER INTENT");
    }
    assert.equal(await roleButton.getAttribute("aria-pressed"), "true");
    assert.equal(await form.getAttribute("data-track-route"), null);
    assert.equal(await form.locator(".context-card").count(), 0);
    await form.locator('button[type="submit"]').first().click();
    await page.getByText("Synthetic inquiry received.", { exact: true }).waitFor();
    assert.equal(submissions.length, 1);
    assert.equal(submissions[0].intentType, role);
    assert.equal(submissions[0].routeContext, "$undefined");
    assert.equal(submissions[0].optionalDetails.routeInterest, undefined);
    await roles.getByRole("button", { name: "Traveler", exact: true }).click();
    assert.equal(await form.getAttribute("data-track-route"), path.includes("type=traveler") ? "china-general" : null);
    console.log(`PASS ${path}: role selection and payload do not inherit a traveler route`);
  } finally {
    await context.close();
  }
}

async function retryWindowCase() {
  const { context, page, pageErrors, submissions } = await isolatedPage({ width: 390, height: 844 });
  try {
    const submit = async () => {
      await page.locator('button[type="submit"]').first().click();
      await page.getByText("Synthetic inquiry received.", { exact: true }).waitFor();
    };
    const note = page.locator("#inquiry-short-note");
    await submit();
    await note.fill(" PRIVATE CONTENT INTENT ");
    await submit();
    assert.deepEqual(submissions[1].retry, submissions[0].retry);
    await page.evaluate(() => {
      const now = Date.now;
      Date.now = () => now() + 16 * 60 * 1000;
    });
    await note.fill("PRIVATE CONTENT INTENT");
    await submit();
    assert.notEqual(submissions[2].retry.nonce, submissions[0].retry.nonce);
    await page.evaluate(() => {
      Object.defineProperty(window.crypto, "randomUUID", { value: undefined });
    });
    await note.fill("PRIVATE UPDATED NOTE");
    await submit();
    assert.equal(submissions[3].retry, "$undefined");
    assert.deepEqual(pageErrors, []);
    console.log("PASS retry window: whitespace ignored, expired attempt replaced, unavailable UUID does not block submission");
  } finally {
    await context.close();
  }
}

async function silentAutofillCase() {
  const { context, page, submissions } = await isolatedPage(
    { width: 390, height: 844 }, "/inquiry?type=partner", { fill: false }
  );
  try {
    await page.evaluate(() => {
      document.getElementById("inquiry-name").value = "PRIVATE AUTOFILL";
      document.getElementById("inquiry-email").value = "private-autofill@example.test";
      document.getElementById("inquiry-short-note").value = "PRIVATE INTENT";
    });
    await page.locator('button[type="submit"]').first().click();
    await page.getByText("Synthetic inquiry received.", { exact: true }).waitFor();
    assert.equal(submissions.length, 1);
    const events = await page.evaluate(() => window.localhostDataLayer.filter(
      ({ event }) => ["inquiry_input_start", "inquiry_submit_attempt"].includes(event)
    ));
    assert.deepEqual(events.map(({ event, intentType }) => [event, intentType]), [
      ["inquiry_input_start", "partner"], ["inquiry_submit_attempt", "partner"]
    ]);
    assert.doesNotMatch(JSON.stringify(events), /private/i);
    console.log("PASS silent autofill: one partner start immediately before the intercepted submission");
  } finally {
    await context.close();
  }
}

async function blockedAnalyticsCase() {
  const { context, page, pageErrors, submissions } = await isolatedPage(
    { width: 390, height: 844 }, "/inquiry?type=traveler&route=shaolin", { blockAnalytics: true }
  );
  try {
    await page.locator('button[type="submit"]').first().click();
    await page.getByText("Synthetic inquiry received.", { exact: true }).waitFor();
    assert.equal(submissions.length, 1);
    assert.equal(submissions[0].routeContext, "shaolin");
    assert.equal(submissions[0].shortNote, "PRIVATE CONTENT INTENT");
    const state = await page.evaluate(() => ({
      failures: [...new Set(window.__analyticsTransportFailures)],
      events: window.localhostDataLayer.map(({ event }) => event)
    }));
    assert.deepEqual(state.failures, ["beacon", "fetch"]);
    assert.ok(state.events.includes("inquiry_submit_attempt"));
    assert.ok(state.events.includes("inquiry_sent"));
    assert.deepEqual(pageErrors, []);
    console.log("PASS blocked analytics: both transports throw, inquiry still displays the intercepted receipt");
  } finally {
    await context.close();
  }
}

try {
  await retryWindowCase();
  await silentAutofillCase();
  await blockedAnalyticsCase();
  await routeRoleEntryCase("/inquiry?type=host&route=shaolin", "host");
  await routeRoleEntryCase("/inquiry?type=partner&route=beijing", "partner");
  await routeRoleEntryCase("/inquiry?type=traveler&route=china-general", "host");
  for (const viewport of [{ width: 375, height: 812 }, { width: 390, height: 844 }, { width: 1280, height: 720 }]) {
    await boundaryCase(viewport);
    await foldedBrowserDetailCase(viewport);
    await representationCase(viewport);
    for (const role of ["host", "partner"]) await roleCase(viewport, role);
    await roleDraftCase(viewport);
  }
} finally {
  await browser.close();
}
