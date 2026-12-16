"use server";

import { createHash, randomUUID } from "node:crypto";
import { headers } from "next/headers";
import {
  localhostContactEmail,
  localhostDeliveryEmail,
  localhostResponseWindow
} from "@/lib/contact";
import { persistLocalhostMetric } from "@/lib/metrics";
import { inquiryRetryWindowMs, orderedInquiryDetails, validInquiryRetry, type InquiryRetry } from "@/lib/inquiryRetry";
import { sendInquiryEmail } from "@/lib/inquiryEmail";
import { normalizeMetricSessionId } from "@/lib/metricSession";
import { normalizeMetricPath, normalizeMetricSource } from "@/lib/metricDimensions";
import { replyDueAt, reviewOwner } from "@/lib/inquiryOperations";
import { readInquiryFields, type InquiryFieldError } from "@/lib/inquiryValidation";

export type LocalhostIntentType = "traveler" | "host" | "partner";

export type LocalhostRouteContext =
  | "shanxi"
  | "shaolin"
  | "huizhou"
  | "shanghai"
  | "beijing"
  | "chengdu"
  | "china-general";

export type LocalhostInquiryPayload = {
  email: string;
  formElapsedMs?: number;
  honeypot?: string;
  intentType: LocalhostIntentType;
  name: string;
  optionalDetails?: Record<string, string>;
  routeContext?: LocalhostRouteContext;
  retry?: InquiryRetry;
  sessionId?: string;
  shortNote?: string;
  sourceLabel?: string;
  sourcePage?: string;
  startedAt?: number;
};

type InquiryConfirmation = {
  inquiryId: string;
  message: string;
  ok: true;
  responseWindow: string;
  summary: {
    email: string;
    intentType: LocalhostIntentType;
    name: string;
    routeContext?: LocalhostRouteContext;
    shortNote?: string;
    sourceLabel?: string;
    sourcePage?: string;
  };
};

export type LocalhostInquiryResult =
  | { ok: false; message: string; fieldError?: InquiryFieldError; errorCode?: "delivery_unconfigured" }
  | (InquiryConfirmation & { delivery: "duplicate" | "email" })
  | (InquiryConfirmation & {
    delivery: "mailto";
    contactEmail: string;
    mailtoHref: string;
    preparedEmail: { body: string; subject: string };
  });

const minimumSubmitDelayMs = 900;
const inquiryWindowMs = 60 * 60 * 1000;
const maxInquiriesPerWindow = 8;
const maxRecentAttempts = 1024;
const maxPrefilledMailtoLength = 1800;
const declinedMessage = "We could not submit your inquiry. Please try again or email us directly.";

type InquiryWindow = {
  count: number;
  startedAt: number;
};

type InquiryAttempt = {
  accepted: boolean;
  createdAt: string;
  expiresAt: number;
  inquiryId: string;
  sourceLabel: string;
  sourcePage: string;
  delivery?: ReturnType<typeof sendInquiryEmail>;
};

// These maps are intentionally small, best-effort protection for warm server
// instances. Delivery remains the source of truth; logs make the outcome auditable.
const inquiryWindows = new Map<string, InquiryWindow>();
const recentAttempts = new Map<string, InquiryAttempt>();

function cleanText(value: unknown, maxLength = 1200) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function isIntentType(value: string): value is LocalhostIntentType {
  return value === "traveler" || value === "host" || value === "partner";
}

function isRouteContext(value: unknown): value is LocalhostRouteContext {
  return [
    "shanxi",
    "shaolin",
    "huizhou",
    "shanghai",
    "beijing",
    "chengdu",
    "china-general"
  ].includes(value as LocalhostRouteContext);
}

function getRequestKey(requestHeaders: Headers) {
  const forwardedFor = requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwardedFor || requestHeaders.get("x-real-ip") || "unknown-request";
}

function pruneInquiryGuards(now: number) {
  for (const [key, window] of inquiryWindows) {
    if (now - window.startedAt > inquiryWindowMs) inquiryWindows.delete(key);
  }

  for (const [key, attempt] of recentAttempts) {
    if (!attempt.delivery && now >= attempt.expiresAt) recentAttempts.delete(key);
  }
}

function logInquiryEvent(
  event: string,
  details: {
    durationMs?: number;
    inquiryId?: string;
    intentType?: LocalhostIntentType;
    providerMessageId?: string;
    routeContext?: LocalhostRouteContext;
    sessionId?: string;
    sourcePage?: string;
  } = {}
) {
  console.info(JSON.stringify({
    kind: "localhost_inquiry",
    recordedAt: new Date().toISOString(),
    event,
    inquiryId: details.inquiryId || "",
    intentType: details.intentType || "",
    providerMessageId: details.providerMessageId || "",
    routeContext: details.routeContext || "",
    sessionId: details.sessionId || "",
    sourcePage: normalizeMetricPath(details.sourcePage),
    durationMs: details.durationMs || 0,
    reviewOwner: reviewOwner(process.env.LOCALHOST_REVIEW_OWNER) || "eric-yao"
  }));

  const metricEvent = {
    delivery_fallback: "inquiry_delivery_fallback",
    delivery_success: "inquiry_delivery_success",
    delivery_unconfigured: "inquiry_delivery_unconfigured",
    duplicate: "inquiry_duplicate",
    honeypot_rejected: "inquiry_honeypot_rejected",
    rate_limited: "inquiry_rate_limited",
    timing_rejected: "inquiry_timing_rejected"
  }[event] as
    | "inquiry_delivery_fallback"
    | "inquiry_delivery_success"
    | "inquiry_delivery_unconfigured"
    | "inquiry_duplicate"
    | "inquiry_honeypot_rejected"
    | "inquiry_rate_limited"
    | "inquiry_timing_rejected"
    | undefined;

  if (metricEvent) {
    void persistLocalhostMetric({
      event: metricEvent,
      intentType: details.intentType,
      inquiryId: details.inquiryId,
      path: normalizeMetricPath(details.sourcePage) || "/inquiry",
      route: details.routeContext,
      sessionId: details.sessionId,
      source: "server_action"
    }, { origin: "server" });
  }
}

function inquiryFingerprint(payload: {
  email: string;
  intentType: LocalhostIntentType;
  name: string;
  details: [string, string][];
  routeContext?: LocalhostRouteContext;
  shortNote: string;
}) {
  return createHash("sha256")
    .update(
      JSON.stringify([
        payload.email,
        payload.intentType,
        payload.name,
        payload.routeContext || "",
        payload.shortNote,
        payload.details
      ])
    )
    .digest("hex");
}

function isRateLimited(requestKey: string, now: number) {
  const current = inquiryWindows.get(requestKey);

  if (!current || now - current.startedAt > inquiryWindowMs) {
    inquiryWindows.set(requestKey, { count: 1, startedAt: now });
    return false;
  }

  current.count += 1;
  return current.count > maxInquiriesPerWindow;
}

function createInquiryId(createdAt: string, deliveryKey?: string) {
  const dateLabel =
    createdAt.match(/^\d{4}-\d{2}-\d{2}/)?.[0] ||
    new Date().toISOString().slice(0, 10);

  return `LH-${dateLabel}-${(deliveryKey ?? randomUUID()).slice(0, 8).toUpperCase()}`;
}

function formatLabel(value: string) {
  return value
    .replace(/([A-Z])/g, " $1")
    .replace(/^./, (char) => char.toUpperCase());
}

function buildInquiryEmailContent(payload: {
  createdAt: string;
  details: [string, string][];
  email: string;
  intentType: LocalhostIntentType;
  inquiryId: string;
  name: string;
  routeContext?: LocalhostRouteContext;
  responseWindow: string;
  shortNote: string;
  sourceLabel: string;
  sourcePage: string;
}) {
  const detailLines = payload.details.map(([key, value]) => `${formatLabel(key)}: ${value}`);

  const bodyLines = [
    "Localhost private route review",
    "",
    `Role: ${payload.intentType}`,
    `Inquiry ID: ${payload.inquiryId}`,
    `Reply expectation: ${payload.responseWindow}`,
    `Name: ${payload.name}`,
    `Reply email: ${payload.email}`,
    payload.routeContext ? `Route context: ${payload.routeContext}` : "",
    payload.shortNote ? `One-sentence intent: ${payload.shortNote}` : "",
    payload.sourcePage ? `Source page: ${payload.sourcePage}` : "",
    payload.sourceLabel ? `Source label: ${payload.sourceLabel}` : "",
    `Prepared at: ${payload.createdAt}`,
    "",
    detailLines.length ? "Optional details:" : "",
    ...detailLines
  ].filter(Boolean);

  const internalBody = [
    ...bodyLines,
    "",
    "First-response standard (internal):",
    `Review owner: ${reviewOwner(process.env.LOCALHOST_REVIEW_OWNER) || "eric-yao"}`,
    "Review status: awaiting inbox confirmation and first human review.",
    `Initial reply target: ${replyDueAt(payload.createdAt, (process.env.LOCALHOST_REVIEW_HOLIDAYS || "").split(",").map((item) => item.trim()))} (China working calendar; recalculate from actual inbox receipt).`,
    "Record inbox receipt, owner, first substantive reply, and next action in the private review ledger. Provider acceptance alone is not inbox receipt.",
    `- Reply ${payload.responseWindow} and keep ${payload.inquiryId} in the thread.`,
    "- Acknowledge one specific detail before proposing a direction.",
    "- Offer one concrete next direction and explain why it fits.",
    "- Ask no more than three next questions.",
    "- State what remains unconfirmed and share only the minimum necessary detail.",
    "- Keep the initiating contact in control; do not approach a traveler, host, or principal directly unless invited."
  ];

  const subject = `Localhost inquiry — ${payload.inquiryId} — ${payload.intentType}${
    payload.routeContext ? ` / ${payload.routeContext}` : ""
  }`;

  return {
    body: bodyLines.join("\n"),
    internalBody: internalBody.join("\n"),
    subject
  };
}

function buildMailtoHref({ body, subject }: { body: string; subject: string }) {
  const addressAndSubject = `mailto:${localhostContactEmail}?subject=${encodeURIComponent(subject)}`;
  try {
    const encodedBody = encodeURIComponent(body.replace(/\r\n|\r|\n/g, "\r\n"));
    const prefilled = `${addressAndSubject}&body=${encodedBody}`;
    return prefilled.length <= maxPrefilledMailtoLength ? prefilled : addressAndSubject;
  } catch (error) {
    if (!(error instanceof URIError)) throw error;
    return addressAndSubject;
  }
}

export async function submitLocalhostInquiry(
  payload: LocalhostInquiryPayload
): Promise<LocalhostInquiryResult> {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return { ok: false, message: declinedMessage };
  }
  const requestHeaders = await headers();
  const requestKey = getRequestKey(requestHeaders);
  const startedAt = Date.now();
  const sessionId = normalizeMetricSessionId(payload.sessionId);
  const routeContext = payload.intentType === "traveler" && isRouteContext(payload.routeContext)
    ? payload.routeContext
    : undefined;

  if (cleanText(payload.honeypot)) {
    logInquiryEvent("honeypot_rejected", {
      sessionId,
      intentType: isIntentType(payload.intentType) ? payload.intentType : undefined,
      routeContext,
      sourcePage: cleanText(payload.sourcePage, 120)
    });
    return { ok: false, message: declinedMessage };
  }

  // Older clients used wall-clock time; a negative age is clock skew, not a fast submission.
  const formElapsedMs = typeof payload.formElapsedMs === "number"
    ? payload.formElapsedMs
    : typeof payload.startedAt === "number" ? startedAt - payload.startedAt : undefined;
  if (formElapsedMs !== undefined && formElapsedMs >= 0 && formElapsedMs < minimumSubmitDelayMs) {
    logInquiryEvent("timing_rejected", {
      sessionId,
      intentType: isIntentType(payload.intentType) ? payload.intentType : undefined,
      routeContext,
      sourcePage: cleanText(payload.sourcePage, 120)
    });
    return {
      message: "Please wait a moment before submitting.",
      ok: false
    };
  }

  if (!isIntentType(payload.intentType)) {
    return {
      message: "Please choose Traveler, Host, or Partner.",
      ok: false
    };
  }

  const fields = readInquiryFields(payload);
  if (!fields.ok) {
    return { ok: false, message: fields.error.message, fieldError: fields.error };
  }
  const { email, name, shortNote, optionalDetails } = fields.value;

  const sourcePage = normalizeMetricPath(payload.sourcePage);
  const sourceLabel = normalizeMetricSource(payload.sourceLabel);
  // A fingerprint and a retried email must use the same field ordering.
  const details = orderedInquiryDetails(optionalDetails);

  const now = Date.now();
  pruneInquiryGuards(now);

  if (isRateLimited(requestKey, now)) {
    logInquiryEvent("rate_limited", {
      sessionId,
      intentType: payload.intentType,
      routeContext,
      sourcePage
    });
    return {
      message: "Please wait before sending another inquiry.",
      ok: false
    };
  }

  const fingerprint = inquiryFingerprint({
    details,
    email,
    intentType: payload.intentType,
    name,
    routeContext,
    shortNote
  });

  // Bind a random form attempt to the validated content. Independent workers
  // can reconstruct the same envelope without sharing or persisting the note.
  const retry = validInquiryRetry(payload.retry, now) ? payload.retry : undefined;
  const deliveryKey = retry
    ? createHash("sha256").update(JSON.stringify([retry.nonce, retry.preparedAt, fingerprint])).digest("hex")
    : undefined;
  const cacheKey = deliveryKey ?? fingerprint;
  let attempt = recentAttempts.get(cacheKey);
  if (attempt?.accepted) {
    logInquiryEvent("duplicate", {
      sessionId,
      inquiryId: attempt.inquiryId,
      intentType: payload.intentType,
      routeContext,
      sourcePage
    });
    return {
      delivery: "duplicate",
      inquiryId: attempt.inquiryId,
      message: "This inquiry was already submitted for private review. Please keep the original reference.",
      ok: true,
      responseWindow: localhostResponseWindow,
      summary: {
        email,
        intentType: payload.intentType,
        name,
        routeContext,
        shortNote,
        sourceLabel,
        sourcePage
      }
    };
  }

  if (!attempt) {
    if (recentAttempts.size >= maxRecentAttempts) {
      // Prefer shedding an old settled record to losing an in-flight reference.
      const oldestSettled = [...recentAttempts].find(([, item]) => !item.delivery)?.[0];
      if (!oldestSettled) return { ok: false, message: "Please wait before sending another inquiry." };
      recentAttempts.delete(oldestSettled);
    }
    const createdAt = new Date(retry?.preparedAt ?? now).toISOString();
    attempt = {
      accepted: false,
      createdAt,
      expiresAt: now + inquiryRetryWindowMs,
      inquiryId: createInquiryId(createdAt, deliveryKey),
      sourceLabel,
      sourcePage
    };
    recentAttempts.set(cacheKey, attempt);
  }

  const { inquiryId } = attempt;
  const emailContent = buildInquiryEmailContent({
    createdAt: attempt.createdAt,
    details,
    email,
    inquiryId,
    intentType: payload.intentType,
    name,
    routeContext,
    responseWindow: localhostResponseWindow,
    shortNote,
    sourceLabel: attempt.sourceLabel,
    sourcePage: attempt.sourcePage
  });
  const pending = attempt.delivery;
  const delivery = pending || sendInquiryEmail({
    body: emailContent.internalBody,
    idempotencyKey: deliveryKey,
    email,
    inquiryId,
    subject: emailContent.subject
  }, {
    apiKey: process.env.RESEND_API_KEY,
    from: process.env.RESEND_FROM_EMAIL,
    to: localhostDeliveryEmail
  });
  attempt.delivery = delivery;
  let emailDelivery: Awaited<ReturnType<typeof sendInquiryEmail>>;
  try {
    emailDelivery = await delivery;
    if (emailDelivery.ok && !attempt.accepted) {
      attempt.accepted = true;
      attempt.expiresAt = Date.now() + inquiryRetryWindowMs;
    }
  } finally {
    if (attempt.delivery === delivery) attempt.delivery = undefined;
  }

  if (!emailDelivery.ok && !localhostContactEmail) {
    if (!pending) logInquiryEvent("delivery_unconfigured", {
      sessionId,
      durationMs: Date.now() - startedAt,
      inquiryId,
      intentType: payload.intentType,
      routeContext,
      sourcePage
    });
    return {
      errorCode: "delivery_unconfigured",
      message: "We could not route your inquiry right now. Please try again shortly.",
      ok: false
    };
  }

  // A coalesced request must not count as a second provider delivery.
  if (!pending) logInquiryEvent(emailDelivery.ok ? "delivery_success" : "delivery_fallback", {
    sessionId,
    durationMs: Date.now() - startedAt,
    inquiryId,
    intentType: payload.intentType,
    providerMessageId: emailDelivery.ok ? emailDelivery.providerMessageId : undefined,
    routeContext,
    sourcePage
  });

  const confirmation = {
    inquiryId,
    ok: true as const,
    responseWindow: localhostResponseWindow,
    summary: {
      email,
      intentType: payload.intentType,
      name,
      routeContext,
      shortNote,
      sourceLabel,
      sourcePage
    }
  };

  if (emailDelivery.ok) {
    return {
      ...confirmation,
      delivery: "email",
      message: `Thank you, ${name}. Your inquiry was submitted for private review.`
    };
  }

  return {
    ...confirmation,
    delivery: "mailto",
    contactEmail: localhostContactEmail,
    mailtoHref: buildMailtoHref(emailContent),
    preparedEmail: { body: emailContent.body, subject: emailContent.subject },
    message: "We could not confirm direct receipt. Your email draft is ready; send it so we can review fit, route direction, and host availability."
  };
}
