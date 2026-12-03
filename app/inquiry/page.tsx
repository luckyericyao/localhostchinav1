import type { Metadata } from "next";
import Link from "next/link";
import { CulturalImageLayer } from "@/components/CulturalImageLayer";
import { LocalhostIntakeForm } from "@/components/LocalhostIntakeForm";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import type {
  LocalhostIntentType,
  LocalhostRouteContext
} from "@/app/actions/submitLocalhostInquiry";
import { localhostReplyTarget } from "@/lib/contact";
import { approvedOperator, publicOperator } from "@/lib/operator";
import { culturalVisualLayers } from "@/lib/content";
import { inquirySensitiveInformationWarning } from "@/lib/inquiryValidation";
import { buildLocalhostPageMetadata } from "@/lib/metadata";
import { normalizeMetricPath, normalizeMetricSource } from "@/lib/metricDimensions";

export const metadata: Metadata = buildLocalhostPageMetadata({
  title: "Private Inquiry — Localhost Global",
  description:
    "Write to Localhost about a private China route, hosting, or a potential collaboration.",
  image: "/images/inquiry-courtyard-threshold.png",
  imageAlt:
    "A quiet Chinese courtyard threshold in natural light with warm stone texture.",
  path: "/inquiry",
  shareTitle: "Begin a Private Conversation"
});

const afterSubmit = [
  "A named Localhost reviewer replies to the initiating contact and reviews intent, timing, route direction, and local feasibility.",
  "We identify the right route direction or chapter.",
  "We suggest the right host role and level of involvement.",
  "We clarify scope, support limits, and what happens next.",
  "We confirm, redirect, or decline plainly when the fit is not right."
];

const firstReviewDeliverables = [
  "A route direction that matches what you want to understand.",
  "The useful host role and support level, if there is a fit.",
  "A clear next decision, including scope, limits, or a direct redirect."
];

const canStayOpen = [
  {
    title: "Dates can be approximate",
    copy:
      "A month, season, or rough window is enough. Exact flights are not needed for the first review."
  },
  {
    title: "The route can be undecided",
    copy:
      "Shanxi, Shaolin, Huizhou, Shanghai, or not sure yet are all acceptable starting points."
  },
  {
    title: "Comfort can be described plainly",
    copy:
      "Private car, walking tolerance, hotel style, food comfort, privacy, and day rhythm can be described in ordinary language."
  },
  {
    title: "Describe practical needs, not private records",
    copy:
      "Tell us about step-free access, dietary needs, children traveling with you, or discretion for work calls without sending private records."
  }
];

type InquiryPageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

const intentTypes = ["traveler", "host", "partner"] as const;
const routeContexts = [
  "shanxi",
  "shaolin",
  "huizhou",
  "shanghai",
  "beijing",
  "chengdu",
  "china-general"
] as const;

function firstValue(value?: string | string[]) {
  if (Array.isArray(value)) return value[0];
  return value;
}

function parseIntent(value?: string): LocalhostIntentType | undefined {
  return intentTypes.includes(value as LocalhostIntentType)
    ? (value as LocalhostIntentType)
    : undefined;
}

function parseRoute(value?: string): LocalhostRouteContext | undefined {
  return routeContexts.includes(value as LocalhostRouteContext)
    ? (value as LocalhostRouteContext)
    : undefined;
}

export default async function InquiryPage({ searchParams }: InquiryPageProps) {
  const params = (await searchParams) || {};
  const intentType = parseIntent(firstValue(params.type)) || "traveler";
  const requestedRoute = parseRoute(firstValue(params.route));
  const futureInterest = requestedRoute === "beijing" || requestedRoute === "chengdu" ? requestedRoute : undefined;
  const routeContext = futureInterest ? undefined : requestedRoute;
  const routeLocked = Boolean(routeContext && routeContext !== "china-general");
  const routeInquiry = intentType === "traveler" && routeLocked;
  const requestedChapter = intentType === "traveler" && requestedRoute && requestedRoute !== "china-general"
    ? requestedRoute.charAt(0).toUpperCase() + requestedRoute.slice(1)
    : null;
  const sourcePage = normalizeMetricPath(firstValue(params.sourcePage)) || "/inquiry";
  const sourceLabel = normalizeMetricSource(firstValue(params.sourceLabel)) || "Inquiry page";
  const operator = publicOperator(process.env);
  const publicContactHref = `mailto:${encodeURIComponent(operator?.contact ?? approvedOperator.contact).replace("%40", "@")}`;
  const emailSubject = intentType === "host" ? "Localhost host inquiry"
    : intentType === "partner" ? "Localhost partnership inquiry"
      : requestedChapter ? `Localhost inquiry: ${requestedChapter}${futureInterest ? " (in development)" : ""}`
        : "Localhost inquiry";
  const fallbackEmailHref = `${publicContactHref}?subject=${encodeURIComponent(emailSubject)}`;

  return (
    <>
      <SiteHeader />
      <main id="main-content" tabIndex={-1}>
        <section className="page-hero support-hero page-hero--inquiry">
          <div>
            <p className="eyebrow">Private Inquiry</p>
            <h1>{routeInquiry ? "Your private China route." : "Begin a private conversation."}</h1>
          </div>
          <div className="page-hero-copy">
            <p>
              {routeInquiry
                ? "Write directly or through someone you trust."
                : "For travelers, local hosts, and prospective partners."}
            </p>
          </div>
        </section>

        <section
          className="section section--inquiry inquiry-intake-section"
          id="private-route"
          tabIndex={-1}
        >
          <div className="inquiry-shell inquiry-shell--wide">
            <noscript className="inquiry-email-fallback">
              <div className="inquiry-copy">
                <h2>Begin by email.</h2>
                {requestedChapter ? (
                  <p>Route interest: {requestedChapter}{futureInterest ? " (in development)" : ""}.</p>
                ) : null}
                <p>Begin with your name, email, and one sentence.</p>
                <p>{inquirySensitiveInformationWarning}</p>
                <a className="button button--dark" href={fallbackEmailHref}>Write to Localhost directly</a>
              </div>
            </noscript>
            <LocalhostIntakeForm
              contactHref={publicContactHref}
              contextLocked={routeLocked}
              initialRouteInterest={futureInterest}
              intentType={intentType}
              routeContext={routeContext}
              sourceLabel={sourceLabel}
              sourcePage={sourcePage}
            />
            <div className="inquiry-copy">
              <div className="inquiry-copy-intro">
                <p className="eyebrow">Step 1: Start</p>
                <h2>Begin with your name, email, and one sentence.</h2>
                <p>
                  {routeInquiry
                    ? "Submit the short version first. A named Localhost reviewer reads it before any host is approached, then checks fit, timing, route direction, and local feasibility."
                    : "Start with a short note. A named Localhost reviewer reads it and considers the fit before suggesting a next step."}
                </p>
                <p className="fine-copy">
                  You may write for yourself or on behalf of a traveler as an
                  assistant, family office, family member, or trusted adviser.
                </p>
              </div>
              <p className="fine-copy">
                {localhostReplyTarget} We reply to the person who began the conversation.
              </p>
              {operator ? (
                <p className="fine-copy">
                  Your point of contact: {operator.name}. You can also write to{" "}
                  <a href={publicContactHref}>{operator.contact}</a>.
                </p>
              ) : null}
              <p className="fine-copy">
                {!routeInquiry ? "For travelers: " : null}
                Pricing depends on route depth, host involvement, logistics,
                city coverage, and support level. Localhost does not quote
                before the route scope is understood.
              </p>
              <div className="review-deliverable-block">
                <p className="eyebrow">{routeInquiry ? "What the first review gives you" : "First review for travelers"}</p>
                <ul className="clean-list">
                  {firstReviewDeliverables.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
                <Link
                  aria-label="See an illustrative first review (opens in a new tab)"
                  className="text-link"
                  data-track-event="review_sample"
                  data-track-source="inquiry_first_review"
                  href="/trust#sample-review"
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  See an illustrative first review
                </Link>
              </div>
            </div>
          </div>
        </section>

        <CulturalImageLayer {...culturalVisualLayers.inquiry} tone="paper" />

        <section className="section section--stone">
          <div className="section-heading section-heading--center">
            <p className="eyebrow">What Can Stay Open</p>
            <h2>You do not need a finished plan before you write.</h2>
            <p>
              The inquiry is not a final itinerary. It helps us understand
              whether the route can be shaped and held well.
            </p>
          </div>
          <div className="support-card-grid">
            {canStayOpen.map((item) => (
              <article className="support-detail-card" key={item.title}>
                <h3>{item.title}</h3>
                <p>{item.copy}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="section section--dark">
          <div className="section-heading">
            <p className="eyebrow">After You Submit</p>
            <h2>{routeInquiry ? "What happens after you submit?" : "What follows a route inquiry?"}</h2>
          </div>
          <ol className="rhythm-list rhythm-list--dark">
            {afterSubmit.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ol>
          <div className="editorial-copy after-submit-note">
            <p>
              Localhost is not an instant booking engine. A private route begins
              only when intent, timing, host fit, and local feasibility align.
            </p>
          </div>
        </section>

        <section className="section final-section">
          <div className="section-heading">
            <p className="eyebrow">A Human Intake</p>
            <h2>No instant booking. No random matching.</h2>
          </div>
          <div className="editorial-copy">
            <p>
              A Localhost inquiry may become a traveler route, host
              conversation, partner discussion, or a polite redirect. Fit,
              safety, timing, and local judgment decide the next step.
            </p>
            <div className="inline-actions">
              <Link className="button button--dark" href="/how-it-works">
                See How It Works
              </Link>
              <Link className="text-link" href="/trust">
                Read the trust model
              </Link>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
