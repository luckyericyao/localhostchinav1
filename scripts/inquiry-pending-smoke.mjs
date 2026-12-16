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

async function pendingCase(viewport, intentType, outcome, routeContext, flexibleChoice = "Huizhou") {
  const general = routeContext === "china-general";
  const futurePreset = { beijing: "Beijing — future route", chengdu: "Chengdu — future route" }[routeContext];
  const flexible = general || Boolean(futurePreset);
  const submittedContext = futurePreset ? undefined : routeContext;
  const entryPath = flexible ? "/china" : `/china/${routeContext}`;
  const entryLabel = general ? "Localhost China page" : "Inquiry page";
  const context = await browser.newContext({ viewport });
  let release;
  const responseGate = new Promise((resolve) => { release = resolve; });
  const submissions = [];
  const retryMessages = {
    "network-error": /could not confirm receipt/,
    unconfigured: /could not route your inquiry/,
    rejection: /wait before sending/,
    blocked: /could not submit/,
    incomplete: /could not confirm receipt/,
    "incomplete-draft": /could not confirm receipt/
  };
  const blockedMessage = "We could not submit your inquiry. Please try again or email us directly.";
  try {
    const clipboardAvailable = viewport.width >= 768;
    await context.addInitScript((available) => {
      navigator.sendBeacon = () => true;
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: { writeText: async (text) => {
          if (!available) throw new Error("Clipboard unavailable in test");
          window.__unconfirmedClipboard = text;
        } }
      });
    }, clipboardAvailable);
    const page = await context.newPage();
    await page.route("**/api/analytics", (route) => route.fulfill({ status: 200, body: "{}" }));
    await page.route("**/_vercel/insights/**", (route) => route.fulfill({ status: 200, body: "" }));
    // Hold the response to test real pending UI, without contacting a provider.
    await page.route("**/inquiry**", async (route) => {
      if (route.request().method() !== "POST") return route.continue();
      assert.ok(route.request().headers()["next-action"]);
      const [payload] = JSON.parse(route.request().postData());
      submissions.push(payload);
      if (submissions.length === 1) await responseGate;
      if (submissions.length === 1 && outcome === "network-error") return route.abort("failed");
      let result;
      if (submissions.length === 1 && outcome === "rejection") {
        result = { ok: false, message: "Please wait before sending another inquiry." };
      } else if (submissions.length === 1 && outcome === "unconfigured") {
        result = { ok: false, errorCode: "delivery_unconfigured", message: "We could not route your inquiry right now. Please try again shortly." };
      } else if (submissions.length === 1 && outcome === "blocked") {
        result = { ok: false, message: blockedMessage };
      } else if (submissions.length === 1 && outcome === "incomplete") {
        result = { ok: true, message: "Synthetic response without a receipt" };
      } else if (submissions.length === 1 && outcome === "incomplete-draft") {
        result = { ok: true, delivery: "mailto", inquiryId: "LH-TEST-INCOMPLETE", message: "Synthetic response without an email draft" };
      } else {
        result = {
          ok: true, delivery: outcome === "mailto" ? "mailto" : "email",
          inquiryId: "LH-TEST-PENDING", responseWindow: "within two working days",
          message: outcome === "mailto" ? "We could not confirm direct receipt. Your email draft is ready." : "Synthetic inquiry received.",
          summary: {
            name: payload.name, email: payload.email, intentType: payload.intentType,
            routeContext: submittedContext, shortNote: payload.shortNote
          },
          ...(outcome === "mailto" ? {
            contactEmail: "owner@example.test",
            preparedEmail: { subject: "Pending-state test", body: payload.shortNote },
            mailtoHref: `mailto:owner@example.test?body=${encodeURIComponent(payload.shortNote)}`
          } : {})
        };
      }
      return route.fulfill({ status: 200, contentType: "text/x-component",
        body: `0:${JSON.stringify({ a: result, f: "" })}\n`
      });
    });

    const query = new URLSearchParams({ type: intentType });
    if (routeContext) {
      query.set("route", routeContext);
      query.set("sourcePage", `${entryPath}?note=PRIVATE SOURCE PAGE`);
      query.set("sourceLabel", general ? entryLabel : "PRIVATE SOURCE LABEL");
    }
    const response = await page.goto(`${baseUrl}/inquiry?${query}`, { waitUntil: "load" });
    assert.equal(response.status(), 200);
    if (futurePreset) {
      assert.equal(await page.getByRole("heading", { level: 1 }).innerText(), "Begin a private conversation.");
      assert.match(await page.locator("#short-note-hint").innerText(), /still in development and is not offered as a confirmed route/);
    }
    const browserOnlyFill = outcome === "network-error";
    if (!browserOnlyFill) {
      await page.locator("#inquiry-name").fill("  PRIVATE PENDING TEST  ");
      await page.locator("#inquiry-email").fill("Private-Pending@Example.Test");
      await page.locator("#inquiry-short-note").fill("PRIVATE PENDING INTENT");
    }
    if (intentType === "traveler") {
      await page.getByRole("checkbox", { name: "I am arranging this on behalf of a traveler" }).check();
      await page.locator('select[name="inquiryMadeBy"]').selectOption("Family office");
      await page.locator('input[name="travelerOrPrincipal"]').fill("PRIVATE PRINCIPAL REFERENCE");
    }
    const detailsLabel = { traveler: "route", host: "host", partner: "partnership" }[intentType];
    await page.getByRole("button", { name: `Add ${detailsLabel} details — optional` }).click();
    assert.equal(await page.getByRole("button", { name: `Hide ${detailsLabel} details` }).getAttribute("aria-expanded"), "true");
    if (routeContext) {
      const routeInterest = page.locator('select[name="routeInterest"]');
      const roles = page.locator(".role-tabs");
      assert.equal(await routeInterest.isDisabled(), !flexible);
      assert.equal(await routeInterest.inputValue(), futurePreset ?? (general ? "" : "Shanxi"));
      assert.equal(await page.locator(".context-card").count(), general ? 0 : 1);
      assert.equal((await page.locator("#short-note-hint").innerText()).includes("Your route is selected"), !flexible);
      assert.equal(await roles.count(), flexible ? 1 : 0);
      if (flexible) {
        await routeInterest.selectOption(flexibleChoice);
        const future = flexibleChoice.endsWith(" — future route");
        const unsure = flexibleChoice === "Not sure yet";
        const expectedCard = unsure ? [] : [flexibleChoice];
        const card = page.locator(".context-card strong");
        const noteHint = page.locator("#short-note-hint");
        const hasNotice = async (locator) => (await locator.textContent()).includes("still in development");
        assert.equal(await hasNotice(routeInterest.locator("..")), future);
        await page.locator(".optional-toggle").click();
        assert.deepEqual(await card.allTextContents(), expectedCard, "Keep the current choice visible with details folded");
        assert.equal(await hasNotice(noteHint), future);
        assert.equal(await page.locator("#inquiry-short-note").inputValue(), "PRIVATE PENDING INTENT");
        assert.equal(await page.locator("#short-note-label").textContent(),
          `What draws you to ${future || unsure ? "China" : flexibleChoice}? *`);
        assert.equal(await page.locator("form[data-inquiry-form]").getAttribute("data-track-route"), submittedContext ?? null);
        await roles.getByRole("button", { name: "Host", exact: true }).click();
        assert.equal(await card.count(), 0);
        assert.equal(await hasNotice(noteHint), false);
        assert.equal(await roles.getByRole("button", { name: "Host", exact: true }).getAttribute("aria-pressed"), "true");
        await roles.getByRole("button", { name: "Traveler", exact: true }).click();
        assert.deepEqual(await card.allTextContents(), expectedCard);
        assert.equal(await hasNotice(noteHint), future);
        await page.locator(".optional-toggle").click();
        assert.equal(await routeInterest.inputValue(), flexibleChoice);
      }
    }
    const detailName = intentType === "traveler" ? "foodPreferences" : intentType === "host" ? "knowledgeAreas" : "organization";
    const expectedDetail = browserOnlyFill ? "PRIVATE BROWSER OPTIONAL CONTEXT" : "PRIVATE OPTIONAL CONTEXT";
    const expectedReply = browserOnlyFill ? "PRIVATE BROWSER REPLY CONTEXT" : "PRIVATE REPLY CONTEXT";
    const expectedChannel = browserOnlyFill ? "WhatsApp" : "Signal";
    await page.locator(`[name="${detailName}"]`).fill("PRIVATE OPTIONAL CONTEXT");
    await page.locator('select[name="preferredReply"]').selectOption("Signal");
    await page.locator('input[name="replyDetails"]').fill("PRIVATE REPLY CONTEXT");

    if (browserOnlyFill) {
      // Model browser-written values without dispatching input or change events.
      await page.evaluate(({ detailName, expectedDetail, expectedReply, expectedChannel }) => {
        document.getElementById("inquiry-name").value = "  PRIVATE PENDING TEST  ";
        document.getElementById("inquiry-email").value = "Private-Pending@Example.Test";
        document.getElementById("inquiry-short-note").value = "PRIVATE PENDING INTENT";
        const controls = document.querySelector("form[data-inquiry-form]").elements;
        controls.namedItem(detailName).value = expectedDetail;
        controls.namedItem("replyDetails").value = expectedReply;
        controls.namedItem("preferredReply").value = expectedChannel;
      }, { detailName, expectedDetail, expectedReply, expectedChannel });
    }
    await page.locator('button[type="submit"]').first().click();
    await page.waitForFunction(() => document.querySelector('button[type="submit"]')?.textContent === "Preparing...");
    const form = page.getByRole("form", { name: "Localhost private inquiry" });
    const editableWhilePending = await form.locator("input, textarea, select, button").evaluateAll((elements) =>
      elements.filter((element) => !element.disabled).map((element) => element.name || element.textContent)
    );
    assert.deepEqual(editableWhilePending, [], "Submission controls must not allow a different identity or draft while pending");
    assert.equal(await form.getAttribute("aria-busy"), "true");
    assert.equal(await page.locator("#inquiry-name").inputValue(), "  PRIVATE PENDING TEST  ");
    assert.equal(await page.locator("#inquiry-email").inputValue(), "Private-Pending@Example.Test");
    assert.equal(await page.locator(`[name="${detailName}"]`).inputValue(), expectedDetail);
    assert.equal(await page.locator('[name="replyDetails"]').inputValue(), expectedReply);
    await page.addScriptTag({ content: axe.source });
    assert.deepEqual(await page.evaluate(async () =>
      (await window.axe.run(document)).violations.map(({ id, nodes }) => ({
        id, nodes: nodes.map(({ target, failureSummary }) => ({ target, failureSummary }))
      }))
    ), []);

    release();
    await page.waitForFunction(() => document.querySelector('button[type="submit"]')?.textContent !== "Preparing...");
    assert.equal(submissions.length, 1);
    const { nonce, preparedAt } = submissions[0].retry;
    assert.match(nonce, /^[0-9a-f-]{36}$/);
    assert.ok(Number.isSafeInteger(preparedAt) && preparedAt > 0);
    assert.equal(submissions[0].name, "PRIVATE PENDING TEST");
    assert.equal(submissions[0].email, "private-pending@example.test");
    assert.equal(submissions[0].intentType, intentType);
    assert.equal(submissions[0].routeContext, submittedContext ?? "$undefined");
    if (routeContext) {
      assert.equal(submissions[0].sourcePage, entryPath);
      assert.equal(submissions[0].sourceLabel, entryLabel);
      assert.equal(await form.getAttribute("data-track-source"), entryLabel);
      assert.equal(await form.getAttribute("data-track-route"), submittedContext ?? null);
      assert.equal(submissions[0].optionalDetails.routeInterest, flexible ? flexibleChoice : "Shanxi");
    }
    assert.equal(submissions[0].optionalDetails[detailName], expectedDetail);
    assert.equal(submissions[0].optionalDetails.preferredReply, expectedChannel);
    assert.equal(submissions[0].optionalDetails.replyDetails, expectedReply);
    assert.equal(await form.getAttribute("aria-busy"), "false");
    assert.equal(await page.locator("#inquiry-name").isDisabled(), false);
    assert.equal(await page.locator(`[name="${detailName}"]`).isDisabled(), false);
    assert.equal(await page.locator('input[name="replyDetails"]').inputValue(), expectedReply);

    if (retryMessages[outcome]) {
      const error = page.locator("#inquiry-error");
      await error.waitFor();
      assert.match(await error.innerText(), retryMessages[outcome]);
      await page.waitForFunction(() => document.activeElement?.id === "inquiry-error");
      const emailContact = error.getByRole("link", { name: "Email Localhost" });
      const review = form.getByText("Review inquiry text", { exact: true });
      const copyButton = form.getByRole("button", { name: "Copy inquiry text", exact: true });
      if (["network-error", "unconfigured", "incomplete", "incomplete-draft"].includes(outcome)) {
        assert.equal(await emailContact.isVisible(), true);
        const href = await emailContact.getAttribute("href");
        assert.match(href, /^mailto:[^?&#]+@[^?&#]+$/, "The link must carry no fields or email body");
        const publicContact = page.locator('.inquiry-copy:not(.inquiry-email-fallback) a[href^="mailto:"]');
        assert.equal(href, await publicContact.getAttribute("href"));
        assert.ok((await emailContact.boundingBox()).height >= 44);
        await page.keyboard.press("Tab");
        assert.equal(await emailContact.evaluate((element) => document.activeElement === element), true);
        assert.equal(await review.count(), 1, "Unconfirmed inquiries must offer a complete text preview");
        assert.equal(await copyButton.count(), 1, "Unconfirmed review must offer one-action copy");
        assert.equal(await review.evaluate((element) => element.parentElement.open), false);
        await page.keyboard.press("Tab");
        assert.equal(await copyButton.evaluate((element) => document.activeElement === element), true);
        assert.ok((await copyButton.boundingBox()).height >= 44);
        await page.keyboard.press("Enter");
        if (clipboardAvailable) {
          await form.getByText("Inquiry text copied. Copying does not send an email.", { exact: true }).waitFor();
          assert.equal(await review.evaluate((element) => element.parentElement.open), false);
          await page.keyboard.press("Tab");
          assert.equal(await review.evaluate((element) => document.activeElement === element), true);
          await page.keyboard.press("Enter");
        } else {
          await form.getByText("Automatic copying is unavailable. Your email text is selected below.", { exact: true }).waitFor();
        }
        const copy = form.getByRole("textbox", { name: "Inquiry text to copy" });
        assert.equal(await copy.getAttribute("readonly"), "");
        const text = await copy.inputValue();
        if (clipboardAvailable) {
          assert.equal(await page.evaluate(() => window.__unconfirmedClipboard), text);
        } else {
          assert.deepEqual(await copy.evaluate((element) => ({
            focused: document.activeElement === element,
            start: element.selectionStart,
            end: element.selectionEnd
          })), { focused: true, start: 0, end: text.length });
        }
        for (const fragment of [
          "An earlier form attempt was not confirmed.",
          "Name: PRIVATE PENDING TEST",
          "Reply email: private-pending@example.test",
          "PRIVATE PENDING INTENT",
          expectedDetail,
          expectedReply,
          `Preferred reply: ${expectedChannel}`
        ]) assert.ok(text.includes(fragment), fragment);
        assert.doesNotMatch(text, /Reference:|Provider|Source label|Source page/);
        assert.equal(text.includes(nonce), false);
      } else {
        assert.equal(await emailContact.count(), 0, "Rate or abuse rejections are not delivery failures");
        assert.equal(await review.count(), 0);
        assert.equal(await copyButton.count(), 0);
      }
      assert.equal(await page.getByRole("region", { name: "Inquiry result" }).count(), 0);
      assert.equal(await form.locator('[aria-invalid="true"]').count(), 0, "A failed request must not blame a valid field");
      assert.equal(await page.evaluate(() => (window.localhostDataLayer || []).some(({ event }) => ["inquiry_sent", "mailto_fallback", "validation_error"].includes(event))), false);
      assert.equal(await page.locator('button[type="submit"]').first().isDisabled(), false);
      assert.equal(await page.locator("#inquiry-short-note").inputValue(), "PRIVATE PENDING INTENT");
      await page.locator('button[type="submit"]').last().click();
      await page.getByText("Synthetic inquiry received.", { exact: true }).waitFor();
      assert.equal(await review.count(), 0);
      assert.equal(submissions.length, 2);
      assert.deepEqual(submissions[1].retry, submissions[0].retry);
      for (const field of ["name", "email", "intentType", "shortNote", "optionalDetails", "routeContext"]) {
        assert.deepEqual(submissions[1][field], submissions[0][field], `Retry changed ${field}`);
      }
    }

    const receipt = page.getByRole("region", { name: "Inquiry result" });
    await receipt.waitFor();
    await page.waitForFunction(() => document.activeElement?.getAttribute("aria-label") === "Inquiry result");
    assert.ok((await receipt.innerText()).includes(`PRIVATE PENDING TEST / ${intentType.charAt(0).toUpperCase() + intentType.slice(1)} / private-pending@example.test`),
      "Receipt identity must use the normalized submitted summary, not current editable fields");
    if (routeContext) {
      const receiptCopy = await receipt.innerText();
      if (flexible) assert.doesNotMatch(receiptCopy, /China general|private China route selected/);
      else assert.match(receiptCopy, / \/ Shanxi/);
    }
    const shownInterest = await receipt.locator("p").filter({ hasText: /^Route interest: / }).allTextContents();
    assert.deepEqual(shownInterest, flexible && flexibleChoice !== "Not sure yet" ? [`Route interest: ${flexibleChoice}`] : []);
    if (process.env.SCREENSHOT_DIR && intentType === "traveler" && outcome === "email" && !routeContext) {
      const directory = resolve(process.env.SCREENSHOT_DIR);
      await mkdir(directory, { recursive: true });
      await receipt.scrollIntoViewIfNeeded();
      await page.screenshot({ path: resolve(directory, `inquiry-receipt-${viewport.width}.png`) });
    }
    assert.equal(await page.locator('button[type="submit"]').first().isDisabled(), true);
    assert.equal(await page.locator('button[type="submit"]').last().isDisabled(), true);
    assert.equal(await page.locator("#inquiry-name").inputValue(), "  PRIVATE PENDING TEST  ");
    assert.equal(await page.locator(`[name="${detailName}"]`).inputValue(), expectedDetail);
    const events = await page.evaluate(() => window.localhostDataLayer || []);
    const starts = events.filter(({ event }) => event === "inquiry_input_start");
    assert.deepEqual(starts.map((item) => item.intentType), [intentType], "A retry must not start a second inquiry");
    const telemetry = JSON.stringify(events);
    assert.equal(telemetry.includes(nonce), false);
    for (const value of ["PRIVATE PENDING TEST", "private-pending@example.test", "PRIVATE PENDING INTENT", expectedDetail, expectedReply]) {
      assert.equal(telemetry.includes(value), false);
    }
    await page.locator("#inquiry-short-note").fill("Revised draft after receipt");
    assert.equal(await receipt.count(), 0);
    assert.equal(await page.locator('button[type="submit"]').first().isDisabled(), false,
      "Intentional new edits should remain possible after the previous response");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), false);
    if (outcome === "network-error") {
      await page.locator('button[type="submit"]').first().click();
      await page.getByText("Synthetic inquiry received.", { exact: true }).waitFor();
      assert.notEqual(submissions[2].retry.nonce, nonce);
    }
    console.log(`PASS ${viewport.width}px ${intentType} ${outcome}${routeContext ? ` ${routeContext}` : ""}: frozen pending controls, intact draft, accurate receipt${retryMessages[outcome] ? ", intact retry" : ""}${browserOnlyFill ? ", browser-written values retained" : ""}, axe 0`);
  } finally {
    release();
    await context.close();
  }
}

try {
  for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 720 }]) {
    for (const intentType of ["traveler", "host", "partner"]) await pendingCase(viewport, intentType, "email");
    for (const outcome of ["mailto", "network-error", "unconfigured", "rejection", "blocked", "incomplete", "incomplete-draft"]) await pendingCase(viewport, "traveler", outcome);
  }
  await pendingCase({ width: 390, height: 844 }, "traveler", "email", "shanxi");
  await pendingCase({ width: 390, height: 844 }, "traveler", "email", "china-general");
  await pendingCase({ width: 390, height: 844 }, "traveler", "email", "china-general", "Not sure yet");
  await pendingCase({ width: 1280, height: 720 }, "traveler", "mailto", "china-general", "Beijing — future route");
  await pendingCase({ width: 390, height: 844 }, "traveler", "email", "beijing", "Beijing — future route");
  await pendingCase({ width: 1280, height: 720 }, "traveler", "mailto", "chengdu", "Huizhou");
  await pendingCase({ width: 390, height: 844 }, "traveler", "email", "beijing", "Chengdu — future route");
} finally {
  await browser.close();
}
