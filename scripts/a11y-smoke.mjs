import { chromium } from "playwright-core";
import axe from "axe-core";

const { source: axeSource } = axe;

const baseUrl = (process.env.SITE_URL || "http://localhost:3000").replace(/\/$/, "");
const executablePath =
  process.env.CHROME_PATH ||
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const routes = [
  "/",
  "/china",
  "/journeys",
  "/china/shanxi",
  "/china/shaolin",
  "/china/huizhou",
  "/china/shanghai",
  "/china/local-hosts",
  "/china/private-routes",
  "/china/real-access",
  "/china/seamless-logistics",
  "/travelers",
  "/hosts",
  "/how-it-works",
  "/about",
  "/host-credits",
  "/trust",
  "/inquiry"
];

let failed = false;
const browser = await chromium.launch({ executablePath, headless: true });
const context = await browser.newContext();
// Audit interactions must not appear as real visitor activity in the funnel.
await context.route("**/api/analytics", (route) =>
  route.fulfill({ status: 200, body: "{}" })
);
await context.route("**/_vercel/insights/**", (route) =>
  route.fulfill({ status: 200, body: "" })
);

async function visit(page, path) {
  const response = await page.goto(`${baseUrl}${path}`, { waitUntil: "load" });
  if (!response || response.status() !== 200) {
    throw new Error(`${path}: expected HTTP 200, got ${response?.status()}`);
  }
  await page.locator("main#main-content").waitFor({ state: "visible" });
  await page.evaluate(() => document.fonts.ready);
}

const page = await context.newPage();
await page.setViewportSize({ height: 844, width: 390 });
await page.addInitScript(() => {
  window.__localhostA11yVitals = { cls: 0, events: [], lcp: 0 };

  if (typeof PerformanceObserver === "undefined") return;

  try {
    if (PerformanceObserver.supportedEntryTypes.includes("largest-contentful-paint")) {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          window.__localhostA11yVitals.lcp = Math.max(
            window.__localhostA11yVitals.lcp,
            entry.startTime
          );
        }
      }).observe({ buffered: true, type: "largest-contentful-paint" });
    }

    if (PerformanceObserver.supportedEntryTypes.includes("layout-shift")) {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (!entry.hadRecentInput) {
            window.__localhostA11yVitals.cls += entry.value || 0;
          }
        }
      }).observe({ buffered: true, type: "layout-shift" });
    }

    if (PerformanceObserver.supportedEntryTypes.includes("event")) {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.interactionId) {
            window.__localhostA11yVitals.events.push(entry.duration);
          }
        }
      }).observe({ buffered: true, type: "event", durationThreshold: 16 });
    }
  } catch {
    // Unsupported performance observers do not block the accessibility audit.
  }
});

for (const path of routes) {
  await visit(page, path);
  await page.addScriptTag({ content: axeSource });

  const axeResults = await page.evaluate(() => window.axe.run(document));
  const audit = await page.evaluate(() => {
    const visiblePrimaryControls = [
      ...document.querySelectorAll("a.button, a.nav-cta, a.discovery-explore, a.discovery-scene-link, .discovery-menu-panel a, button, summary")
    ].filter((node) => {
      const box = node.getBoundingClientRect();
      return box.width > 0 && box.height > 0;
    });
    const smallControls = visiblePrimaryControls.filter((node) => {
      const box = node.getBoundingClientRect();
      return box.width < 44 || box.height < 44;
    });
    const ids = [...document.querySelectorAll("[id]")].map((node) => node.id);

    return {
      duplicateIds: ids.filter((id, index) => ids.indexOf(id) !== index),
      mainCount: document.querySelectorAll("main").length,
      mainId: document.querySelector("main")?.id || "",
      mainFocusTarget: document.querySelector("main")?.getAttribute("tabindex") === "-1",
      missingAlt: document.querySelectorAll("img:not([alt])").length,
      overflowX: document.documentElement.scrollWidth > window.innerWidth,
      smallControls: smallControls.map((node) =>
        (node.textContent || "").trim().replace(/\s+/g, " ").slice(0, 60)
      )
    };
  });

  const blockingViolations = axeResults.violations.filter(
    (violation) => violation.impact === "critical" || violation.impact === "serious"
  );
  const axeSummary = axeResults.violations
    .map(
      (violation) =>
        `${violation.id}:${violation.impact}:${violation.nodes
          .map((node) => node.target.join(" "))
          .join(",")}`
    )
    .join("|");
  const problems = [
    ...blockingViolations.map((violation) => `axe:${violation.id}`),
    ...(audit.duplicateIds.length ? ["duplicate ids"] : []),
    ...(audit.mainCount !== 1 || audit.mainId !== "main-content" || !audit.mainFocusTarget
      ? ["main landmark"]
      : []),
    ...(audit.missingAlt ? ["missing image alt"] : []),
    ...(audit.overflowX ? ["horizontal overflow"] : []),
    ...(audit.smallControls.length ? ["primary control below 44px"] : [])
  ];

  if (problems.length) {
    console.error(`FAIL ${path}: ${problems.join(", ")}`);
    failed = true;
  } else {
    console.log(
      `PASS ${path}: axe violations ${axeSummary || "0"}, serious/critical 0, landmarks, alt text, and controls`
    );
  }

  if (path === "/") {
    await page.keyboard.press("Tab");
    const skipFocused = await page.evaluate(
      () => document.activeElement?.classList.contains("skip-link")
    );

    if (!skipFocused) {
      console.error("FAIL /: skip link is not first keyboard target");
      failed = true;
    } else {
      console.log("PASS /: skip link is first keyboard target");
    }

    const menuSummary = page.locator(".discovery-menu summary");
    if (await menuSummary.innerText() !== "Menu" || await menuSummary.getAttribute("aria-label") !== null) {
      console.error("FAIL /: discovery menu does not use its visible label");
      failed = true;
    } else {
      console.log("PASS /: discovery menu uses its visible label");
    }
    await menuSummary.click();
    const chapterLinks = await page.locator("[data-discovery-chapter]").count();
    const contactVisible = await page.locator('header [data-track-source="header"]').isVisible();
    if (chapterLinks !== 4 || !contactVisible) {
      console.error("FAIL /: discovery menu must expose four chapters and contact");
      failed = true;
    } else {
      console.log("PASS /: discovery menu exposes four chapters and contact");
    }
    await page.keyboard.press("Escape");
    if (await page.locator(".discovery-menu").getAttribute("open") !== null ||
      !await menuSummary.evaluate((element) => element === document.activeElement)) {
      console.error("FAIL /: Escape must dismiss the menu and return focus");
      failed = true;
    }
  }

  if (path === "/inquiry") {
    const inquiryLayout = await page.evaluate(() => {
      const desktopIntro = document.querySelector(".inquiry-copy-intro");
      const mobilePrivacy = document.querySelector(
        ".privacy-boundary--standalone"
      );
      const requiredIntake = [
        document.querySelector("#inquiry-name"),
        document.querySelector("#inquiry-email"),
        document.querySelector("#inquiry-short-note"),
        document.querySelector(".role-tabs"),
        document.querySelector(".localhost-intake-submit button[type='submit']")
      ];
      const requiredBottom = Math.max(
        ...requiredIntake.map((node) =>
          node ? node.getBoundingClientRect().bottom + window.scrollY : Infinity
        )
      );

      return {
        privacyCount: document.querySelectorAll(".privacy-boundary").length,
        mobileIntroDisplay: desktopIntro
          ? getComputedStyle(desktopIntro).display
          : "missing",
        mobilePrivacyDisplay: mobilePrivacy
          ? getComputedStyle(mobilePrivacy).display
          : "missing",
        requiredBottom,
        requiredFieldsPresent: requiredIntake.every(Boolean),
        requiredWithinOneAndHalfScreens:
          requiredBottom <= window.innerHeight * 1.5
      };
    });

    if (
      inquiryLayout.mobileIntroDisplay !== "none" ||
      inquiryLayout.mobilePrivacyDisplay === "none" ||
      inquiryLayout.privacyCount !== 1 ||
      !inquiryLayout.requiredFieldsPresent ||
      !inquiryLayout.requiredWithinOneAndHalfScreens
    ) {
      console.error(
        `FAIL /inquiry: mobile hierarchy or privacy styling regressed ${JSON.stringify(inquiryLayout)}`
      );
      failed = true;
    } else {
      console.log(
        "PASS /inquiry: required intake stays within 1.5 mobile screens and privacy guidance remains visible"
      );
    }

    await page.getByRole("checkbox", { name: "I am arranging this on behalf of a traveler" }).check();
    await page
      .getByRole("button", { name: "Add route details — optional" })
      .click();
    const representationOptions = await page
      .locator('select[name="inquiryMadeBy"] option')
      .allTextContents();
    const delegatedInquiryLayout = await page.evaluate(() => ({
      principalFieldVisible: Boolean(
        document.querySelector('input[name="travelerOrPrincipal"]')?.offsetParent
      ),
      replyFieldVisible: Boolean(
        document.querySelector('select[name="preferredReply"]')?.offsetParent
      ),
      overflowX: document.documentElement.scrollWidth > window.innerWidth
    }));

    if (
      !representationOptions.includes("Executive or personal assistant") ||
      !representationOptions.includes("Family office") ||
      !delegatedInquiryLayout.principalFieldVisible ||
      !delegatedInquiryLayout.replyFieldVisible ||
      delegatedInquiryLayout.overflowX
    ) {
      console.error(
        `FAIL /inquiry: delegated inquiry path regressed ${JSON.stringify({ representationOptions, ...delegatedInquiryLayout })}`
      );
      failed = true;
    } else {
      console.log(
        "PASS /inquiry: delegated inquiry and reply-preference controls are usable on mobile"
      );
    }
  }

  if (path === "/journeys") {
    const mobileRouteDecision = await page.evaluate(() => {
      const cards = [...document.querySelectorAll(".journey-comparison-card")];
      const bounds = cards.map((card) => card.getBoundingClientRect());

      return {
        cardCount: cards.length,
        cardBottoms: bounds.map((box) => Math.round(box.bottom)),
        allRoutesVisible: bounds.every((box) => box.top >= 0 && box.bottom <= window.innerHeight && box.height >= 44)
      };
    });

    if (
      mobileRouteDecision.cardCount !== 4 ||
      !mobileRouteDecision.allRoutesVisible
    ) {
      console.error(
        `FAIL /journeys: four active routes must fit the initial mobile viewport ${JSON.stringify(mobileRouteDecision)}`
      );
      failed = true;
    } else {
      console.log(
        "PASS /journeys: all four active routes fit the initial mobile viewport"
      );
    }
  }
}

const desktopRoutesPage = await context.newPage();
for (const viewport of [
  { height: 720, width: 1280 },
  { height: 900, width: 1440 }
]) {
  await desktopRoutesPage.setViewportSize(viewport);
  await visit(desktopRoutesPage, "/journeys");
  const desktopRouteDecision = await desktopRoutesPage.evaluate(() => {
    const cards = [...document.querySelectorAll(".journey-comparison-card")];
    const bounds = cards.map((card) => {
      const box = card.getBoundingClientRect();
      return { bottom: Math.round(box.bottom), top: Math.round(box.top) };
    });

    return {
      allRoutesInFirstViewport:
        cards.length === 4 &&
        bounds.every((box) => box.top >= 0 && box.bottom <= window.innerHeight),
      bounds,
      cardCount: cards.length
    };
  });

  if (!desktopRouteDecision.allRoutesInFirstViewport) {
    console.error(
      `FAIL /journeys at ${viewport.width}x${viewport.height}: four active routes do not fit in the initial desktop viewport ${JSON.stringify(desktopRouteDecision)}`
    );
    failed = true;
  } else {
    console.log(
      `PASS /journeys at ${viewport.width}x${viewport.height}: all four active routes are comparable in the initial desktop viewport`
    );
  }
}

const activeRoutePaths = [
  "/china/shanxi",
  "/china/shaolin",
  "/china/huizhou",
  "/china/shanghai"
];

for (const routePath of activeRoutePaths) {
  await visit(desktopRoutesPage, routePath);
  const routeDecisionAudit = await desktopRoutesPage.evaluate(() => {
    const explore = document.querySelector('.chapter-opening a[href="#chapter-places"]');
    const ctaBox = explore?.getBoundingClientRect();
    const sections = [...document.querySelectorAll("main > section")];
    const galleryIndex = sections.findIndex((section) => section.id === "chapter-places");
    const fitIndex = sections.findIndex((section) => section.classList.contains("route-decision-section"));

    return {
      compactSectionCount: document.querySelectorAll("main > section").length,
      fitSectionPresent: Boolean(document.querySelector(".route-decision-section")),
      placesBeforeFit: galleryIndex > 0 && galleryIndex < fitIndex,
      finalInquiryPresent: Boolean(document.querySelector('[data-track-source="route_final"]')),
      explorationInFirstViewport: Boolean(
        ctaBox &&
          ctaBox.top >= 0 &&
          ctaBox.bottom <= window.innerHeight &&
          ctaBox.width > 0 &&
          ctaBox.height >= 44
      )
    };
  });

  if (
    !routeDecisionAudit.fitSectionPresent ||
    !routeDecisionAudit.explorationInFirstViewport ||
    !routeDecisionAudit.placesBeforeFit ||
    !routeDecisionAudit.finalInquiryPresent ||
    routeDecisionAudit.compactSectionCount > 6
  ) {
    console.error(
      `FAIL ${routePath}: discovery and practical hierarchy regressed ${JSON.stringify(routeDecisionAudit)}`
    );
    failed = true;
  } else {
    console.log(
      `PASS ${routePath}: exploration opens the chapter, places precede fit, later inquiry remains, six sections maximum`
    );
  }
}
await desktopRoutesPage.close();

await visit(page, "/");
await page.waitForTimeout(1200);
const vitals = await page.evaluate(() => {
  const measured = window.__localhostA11yVitals;
  const interactionDurations = measured.events;

  return {
    cls: Math.round(measured.cls * 10000) / 10000,
    inp: interactionDurations.length
      ? Math.round(Math.max(...interactionDurations))
      : null,
    lcp: measured.lcp ? Math.round(measured.lcp) : null
  };
});
console.log(`Homepage lab smoke (warm, unthrottled; not field Core Web Vitals): ${JSON.stringify(vitals)}`);
if (vitals.inp === null) {
  console.warn("WARN /: no interaction latency sample; INP target remains unverified");
}

if (vitals.lcp === null) {
  console.warn("WARN /: LCP was not exposed by this headless browser run");
}

if (vitals.lcp !== null && vitals.lcp >= 2500) {
  console.error("FAIL /: LCP is at or above 2.5s");
  failed = true;
}
if (vitals.cls >= 0.1) {
  console.error("FAIL /: CLS is at or above 0.1");
  failed = true;
}
if (vitals.inp !== null && vitals.inp >= 200) {
  console.error("FAIL /: observed interaction latency is at or above 200ms");
  failed = true;
}

await browser.close();
if (failed) process.exitCode = 1;
