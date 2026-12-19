import { requestSmokeResource } from "./smoke-request.mjs";

const baseUrl = (process.env.SITE_URL || "http://localhost:3000").replace(/\/$/, "");
const hostname = new URL(baseUrl).hostname;
const readOnly = process.env.SMOKE_READ_ONLY === "1" ||
  !["localhost", "127.0.0.1", "[::1]"].includes(hostname);
const expectedRevision = process.env.SITE_REVISION;
if (expectedRevision !== undefined &&
  (expectedRevision.length !== 40 || /[^a-f0-9]/.test(expectedRevision))) {
  throw new Error("SITE_REVISION must be a full lowercase Git commit SHA.");
}

function request(path, options) {
  return requestSmokeResource(`${baseUrl}${path}`, options);
}

const routes = [
  "/",
  "/china",
  "/journeys",
  "/china/shanxi",
  "/china/shaolin",
  "/china/huizhou",
  "/china/shanghai",
  "/china/real-access",
  "/china/local-hosts",
  "/china/private-routes",
  "/china/seamless-logistics",
  "/travelers",
  "/hosts",
  "/host-credits",
  "/about",
  "/how-it-works",
  "/trust",
  "/inquiry"
];

const expectedContent = new Map([
  ["/", ["China.", "Explore the chapters", "Stone, timber, and the roads between.", "Begin a conversation"]],
  ["/china", ["Four local perspectives.", "Place before plans", "Compare the four routes"]],
  ["/china/shanxi", ["Flagship China Route", "Shanxi In Detail", "Follow stone and timber"]],
  ["/china/shaolin", ["Around Shaolin", "Training visits require permission"]],
  ["/china/huizhou", ["Village &amp; Mountain", "with Huangshan added when weather and route length allow"]],
  ["/china/shanghai", ["The Bund, dinner, after dark.", "Entry and availability are checked"]],
  ["/china/real-access", ["Permission before access", "A visit depends on invitation, permission"]],
  ["/travelers", ["The parts of a private route.", "A clear route, a considered host, practical support."]],
  ["/about", ["What Localhost does.", "Your Point of Contact", "Eric Yao"]],
  [
    "/journeys",
    [
      "Four routes into China.",
      "View Shanxi",
      "View Shaolin",
      "View Huizhou",
      "View Shanghai"
    ]
  ],
  [
    "/trust",
    [
      "Assistants, family offices, family members, and trusted advisers",
      "Do not add Pingyao unless the route gains a sixth day.",
      "We aim to reply",
      "after receiving your inquiry.",
      "not a client testimonial"
    ]
  ],
  [
    "/inquiry",
    [
      "Begin a private conversation.",
      "For travelers, local hosts, and prospective partners.",
      "We aim to reply",
      "after receiving your inquiry.",
      "See an illustrative first review"
    ]
  ]
]);

const expectedTracking = new Map([
  ["/", ['data-track-event="route_select"', 'data-track-event="request_route"']],
  ["/china", ['data-track-event="route_select"', 'data-track-event="request_route"']],
  ["/journeys", ['data-track-event="route_select"', 'data-track-event="request_route"']],
  ["/travelers", ['data-track-event="request_route"']],
  ["/trust", ['data-track-event="request_route"']],
  ["/inquiry", ['data-track-event="review_sample"']],
  ["/how-it-works", ['data-track-event="request_route"']]
]);

const expectedShareImages = new Map([
  ["/", "/images/temple-of-heaven-centered-hero.png"],
  ["/china", "/images/china-ancient-landscape.png"],
  ["/journeys", "/images/real-ancient-china-hero.png"],
  ["/china/shanxi", "/images/shanxi-ancient-grotto.png"],
  ["/china/shaolin", "/images/shaolin-temple-gate.png"],
  ["/china/huizhou", "/images/huizhou-rain-courtyard.png"],
  ["/china/shanghai", "/images/shanghai-bund-walk.png"],
  ["/trust", "/images/trust-courtyard-wall.png"],
  ["/inquiry", "/images/inquiry-courtyard-threshold.png"]
]);

const productionUrl = "https://localhostglobal.vercel.app";

const activeRoutePaths = new Set([
  "/china/shanxi", "/china/shaolin", "/china/huizhou", "/china/shanghai"
]);

const retiredEditorialCopy = [
  "Visual Entry",
  "different visual temperature",
  "The page should let",
  "The visual language should",
  "visible cultural texture",
  "Practice culture is shown",
  "Training is presented",
  "Shanxi should feel",
  "Shaolin should read",
  "Huizhou should feel",
  "Shanghai should not read",
  "Localhost should feel thoughtful",
  "A few words repeat across the site"
];

const retiredRouteHeadings = [
  "The shape, the trade-offs, and who it suits.",
  "The Route Can Lean Toward",
  "Choose Another Route If",
  "Compact entry points, held with context.",
  "Local judgment changes what the traveler can read.",
  "Route Variants",
  "Different ways into the same chapter."
];

let failed = false;
let awaitingRevision = false;
const titles = new Set();
const shareTitles = new Set();
const canonicalUrl = (path) => path === "/" ? productionUrl : `${productionUrl}${path}`;

for (const path of routes) {
  let pageFailed = false;
  const failPage = (reason) => {
    console.error(`FAIL ${path}: ${reason}`);
    pageFailed = true;
    failed = true;
  };
  const response = await request(path);
  const body = await response.text();
  const expected = expectedContent.get(path) || [];

  if (response.status !== 200) {
    failPage(`HTTP ${response.status}`);
    continue;
  }

  if (expectedRevision !== undefined) {
    const actualRevision = response.headers.get("x-localhost-revision");
    if (actualRevision !== expectedRevision) {
      const mismatch = `expected revision ${expectedRevision}, got ${actualRevision ?? "no revision header"}`;
      if (actualRevision?.length === 40 && !/[^a-f0-9]/.test(actualRevision)) {
        console.error(`PENDING ${path}: ${mismatch}`);
        awaitingRevision = true;
      } else {
        failPage(mismatch);
      }
      continue;
    }
  }

  if ((path === "/trust" || path === "/inquiry") && body.includes("usually replies")) {
    failPage("a reply target must not be described as observed performance");
  }

  for (const marker of expected) {
    if (!body.includes(marker)) {
      failPage(`missing expected content: ${marker}`);
    }
  }

  for (const marker of retiredEditorialCopy) {
    if (body.includes(marker)) {
      failPage(`internal editorial direction remains: ${marker}`);
    }
  }

  for (const marker of expectedTracking.get(path) || []) {
    if (!body.includes(marker)) {
      failPage(`missing tracking marker: ${marker}`);
    }
  }

  const canonicalHref = canonicalUrl(path);
  if (!body.includes(`rel="canonical" href="${canonicalHref}"`) ||
    !body.includes(`property="og:url" content="${canonicalHref}"`)) {
    failPage(`canonical and Open Graph URLs must match ${canonicalHref}`);
  }
  const title = body.match(/<title>([^<]+)<\/title>/)?.[1];
  const shareTitle = body.match(/property="og:title" content="([^"]+)"/)?.[1];
  if (!title || titles.has(title) || !shareTitle || shareTitles.has(shareTitle)) {
    failPage("expected distinct browser and Open Graph titles");
  }
  titles.add(title);
  shareTitles.add(shareTitle);

  const shareImage = expectedShareImages.get(path);
  if (shareImage) {
    if (
      !body.includes(
        `property="og:image" content="${productionUrl}${shareImage}"`
      )
    ) {
      failPage("missing page-specific Open Graph image");
    }
    if (!body.includes('name="twitter:card" content="summary_large_image"')) {
      failPage("missing large Twitter share card");
    }
  }

  if (activeRoutePaths.has(path) && !body.includes("data-route-page")) {
    failPage("missing route page marker");
    continue;
  }

  if (
    path === "/inquiry" &&
    (!body.includes('id="inquiry-name"') ||
      !body.includes('name="name"') ||
      !body.includes('data-representation-options="optional"') ||
      !body.includes('data-reply-preference="optional"'))
  ) {
    failPage("identity or reply-preference fields are missing");
  }

  if (activeRoutePaths.has(path)) {
    for (const retiredHeading of retiredRouteHeadings) {
      if (body.includes(retiredHeading)) {
        failPage(`retired repetitive route heading remains: ${retiredHeading}`);
      }
    }

    const requiredRouteSections = [
      'id="route-fit-title"',
      'data-track-source="route_fit"',
      "Compare the four routes",
      "Season, comfort and local support",
      "Possible themes",
      "Example Rhythm",
      'id="route-support-title"',
      "Host &amp; Support",
      "What to check first",
      "If plans change",
      "A driver is arranged separately.",
      "third-party costs and cancellation terms",
      "support hours and a reply window"
    ];

    for (const section of requiredRouteSections) {
      if (!body.includes(section)) {
        failPage(`missing compact route section: ${section}`);
      }
    }

    if (!body.includes('data-track-source="route_final"')) {
      failPage("missing end-of-chapter inquiry path");
    }
  }

  if (!pageFailed) {
    console.log(`PASS ${path} (${Buffer.byteLength(body)} bytes)${expectedRevision ? ` revision ${expectedRevision}` : ""}`);
  }
}

for (const path of new Set(expectedShareImages.values())) {
  const response = await request(path, { method: "HEAD" });
  const mediaType = response.headers.get("content-type")?.split(";")[0];
  const length = response.headers.get("content-length");
  if (response.status !== 200 || mediaType !== "image/png" || !/^[1-9]\d*$/.test(length ?? "")) {
    console.error(`FAIL ${path}: expected a nonempty PNG share image (HTTP ${response.status}, ${mediaType ?? "no content type"}, length ${length ?? "unknown"})`);
    failed = true;
  } else {
    console.log(`PASS ${path}: PNG share image (${length} bytes)`);
  }
}

const sitemap = await request("/sitemap.xml");
const sitemapUrls = [...(await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => url);
const expectedSitemap = new Set(routes.map(canonicalUrl));
if (sitemap.status !== 200 || sitemapUrls.length !== expectedSitemap.size ||
  new Set(sitemapUrls).size !== sitemapUrls.length ||
  !sitemapUrls.every((url) => expectedSitemap.has(url))) {
  console.error("FAIL /sitemap.xml: expected every core canonical URL exactly once");
  failed = true;
} else {
  console.log(`PASS /sitemap.xml: ${sitemapUrls.length} canonical URLs`);
}

for (const path of ["/china/beijing", "/page-not-found-check"]) {
  const response = await request(path);
  const html = await response.text();
  if (response.status !== 404 || !html.includes("Page not found.") ||
    !/<meta name="robots" content="noindex(?:,[^"]*)?"\s*\/?\s*>/.test(html) ||
    !html.includes("Explore China Routes") || !html.includes("Return home")) {
    console.error(`FAIL ${path}: expected a non-indexed 404 with recovery links`);
    failed = true;
  } else {
    console.log(`PASS ${path}: HTTP 404, noindex, recovery links`);
  }
}

const analyticsEvents = readOnly ? [] : [
  {
    event: "route_view",
    path: "/china/shanxi",
    route: "Shanxi",
    source: "smoke"
  },
  {
    event: "route_select",
    path: "/journeys",
    route: "Shaolin",
    source: "smoke"
  },
  {
    event: "inquiry_submit_attempt",
    path: "/inquiry",
    source: "smoke"
  },
  {
    event: "inquiry_error",
    path: "/inquiry",
    source: "smoke"
  },
  {
    event: "review_sample",
    path: "/inquiry",
    source: "smoke"
  },
  {
    event: "web_vital",
    metricName: "CLS",
    path: "/",
    source: "smoke",
    value: 0
  }
];

for (const metric of analyticsEvents) {
  const analyticsResponse = await request("/api/analytics", {
    body: JSON.stringify({
      ...metric,
      sessionId: "smoke-test-session"
    }),
    headers: { "Content-Type": "application/json" },
    method: "POST"
  });

  if (!analyticsResponse.ok) {
    console.error(
      `FAIL /api/analytics (${metric.event}): HTTP ${analyticsResponse.status}`
    );
    failed = true;
  } else {
    console.log(`PASS /api/analytics (${metric.event})`);
  }
}

if (hostname.endsWith(".vercel.app")) {
  const analyticsScriptResponse = await request("/_vercel/insights/script.js");

  if (!analyticsScriptResponse.ok) {
    console.error(
      `FAIL /_vercel/insights/script.js: HTTP ${analyticsScriptResponse.status}`
    );
    failed = true;
  } else {
    console.log("PASS /_vercel/insights/script.js");
  }
}

if (failed) process.exitCode = 1;
else if (awaitingRevision) process.exitCode = 2;
