"use client";

import { FormEvent, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { getAnonymousSessionId, trackLocalhostEvent } from "@/components/LocalhostAnalytics";
import { inquiryRetryWindowMs, orderedInquiryDetails, type InquiryRetry } from "@/lib/inquiryRetry";
import { buildInquiryHref } from "@/lib/inquiryLinks";
import { inquirySensitiveInformationWarning, inquiryTextLimits, readInquiryFields } from "@/lib/inquiryValidation";
import {
  submitLocalhostInquiry,
  type LocalhostIntentType,
  type LocalhostInquiryResult,
  type LocalhostRouteContext
} from "@/app/actions/submitLocalhostInquiry";

type LocalhostIntakeFormProps = {
  compact?: boolean;
  contactHref?: string;
  contextLocked?: boolean;
  defaultMessage?: string;
  embedded?: boolean;
  initialRouteInterest?: "beijing" | "chengdu";
  intentType?: LocalhostIntentType;
  routeContext?: LocalhostRouteContext;
  showRoleTabs?: boolean;
  sourceLabel?: string;
  sourcePage?: string;
};

type DetailField = {
  helper?: string;
  label: string;
  name: string;
  options?: string[];
  placeholder?: string;
  type?: "input" | "select" | "textarea";
};

function isInquiryField(target: EventTarget): target is HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement {
  if (target instanceof HTMLSelectElement) return !target.disabled;
  if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) return false;
  return !target.disabled && !target.readOnly && target.name !== "companyWebsite" &&
    (target instanceof HTMLTextAreaElement || target.type === "text" || target.type === "email");
}

type RoleDraft = { shortNote: string; details: Record<string, string> };
type DraftAttempt = {
  digest: string;
  retry: InquiryRetry;
  sourceLabel?: string;
  sourcePage?: string;
};
type InquiryReceipt = Extract<LocalhostInquiryResult, { ok: true }> & { submittedRouteInterest?: string };

const subscribeToHydration = () => () => {};
const shortNoteLimitLabel = inquiryTextLimits.shortNote.toLocaleString("en-US");

const routeLabels: Record<Exclude<LocalhostRouteContext, "china-general">, string> = {
  beijing: "Beijing — future route",
  chengdu: "Chengdu — future route",
  huizhou: "Huizhou",
  shanghai: "Shanghai",
  shanxi: "Shanxi",
  shaolin: "Shaolin"
};
const namedRoutes = ["shanxi", "shaolin", "huizhou", "shanghai", "beijing", "chengdu"] as const;
const namedRouteInterests = namedRoutes.map((route) => routeLabels[route]);
const futureRouteNotice = "This chapter is still in development and is not offered as a confirmed route.";

const routeExamples: Partial<Record<LocalhostRouteContext, string>> = {
  shanxi: "Could we spend a morning looking at the timber halls around Datong?",
  shaolin: "We’d like to walk on Mount Song and learn how people train today.",
  huizhou: "Could we spend a day between a riverside village and the tea fields?",
  shanghai: "We land in the afternoon. Is there time for a Bund walk before dinner?"
};

const roleCopy: Record<LocalhostIntentType, {
  detailScope: string;
  example: string;
  helper: string;
  label: string;
}> = {
  host: {
    detailScope: "host",
    example: "I can explain the carvings in our village halls in Huizhou.",
    helper: "Mention where you live and what you know well.",
    label: "What could you share with a visitor?"
  },
  partner: {
    detailScope: "partnership",
    example: "Our gallery would like to offer a tour with the curator.",
    helper: "A sentence about your work and the idea is enough.",
    label: "How would you like to work together?"
  },
  traveler: {
    detailScope: "route",
    example: "We have five days in spring and love old temples and long walks.",
    helper: "Dates can stay open.",
    label: "What draws you to China?"
  }
};

const travelerDetails: DetailField[] = [
  {
    helper: "City and country are enough.",
    label: "Where are you from?",
    name: "origin",
    placeholder: "London, UK / New York, USA / Singapore"
  },
  {
    helper: "A month, season, or rough window is fine.",
    label: "When are you considering China?",
    name: "timing",
    placeholder: "Next spring, late autumn, or not sure yet"
  },
  {
    helper: "Include children or private group size if relevant.",
    label: "Number of travelers",
    name: "travelers",
    placeholder: "Solo, 2 adults, family of 4"
  },
  {
    helper: "Total China time or time for this route both work.",
    label: "Trip length",
    name: "tripLength",
    placeholder: "3 to 5 days, one week, or flexible"
  },
  {
    helper: "Choose a route if one already feels right.",
    label: "Route interest",
    name: "routeInterest",
    options: [...namedRouteInterests, "Not sure yet"],
    type: "select"
  },
  {
    helper: "This helps us read pace and expectations.",
    label: "Travel style",
    name: "travelStyle",
    options: [
      "Slow cultural route",
      "High-comfort private travel",
      "Family or private group",
      "Founder / executive rhythm",
      "Returning diaspora",
      "Not sure yet"
    ],
    type: "select"
  },
  {
    helper: "It is fine to choose not sure yet.",
    label: "Support needed",
    name: "supportNeeded",
    options: [
      "Route advisory",
      "Hosted private route",
      "Fully held China route",
      "Food, movement, and local interpretation",
      "Apps, payments, and translation support",
      "Not sure yet"
    ],
    type: "select"
  },
  {
    helper: "Tell us what you love, avoid, or cannot eat.",
    label: "Food preferences",
    name: "foodPreferences",
    placeholder: "No pork, loves noodles, mild spice, vegetarian meals",
    type: "textarea"
  },
  {
    helper: "A plain phrase is enough.",
    label: "Comfort level",
    name: "comfortLevel",
    placeholder: "High-comfort, flexible, family-friendly, simple but clean"
  },
  {
    helper: "Name a style, standard, or hotel you like.",
    label: "Hotel direction",
    name: "hotelDirection",
    placeholder: "Quiet boutique, high-comfort international hotel, local design hotel"
  },
  {
    helper: "This helps route timing and fatigue.",
    label: "Transport preference",
    name: "transportPreference",
    placeholder: "Private car, rail when sensible, minimal long drives"
  },
  {
    helper: "Describe the kind of person you would trust beside you.",
    label: "Host style",
    name: "hostStyle",
    placeholder: "Quiet interpreter, food person, culture specialist, executive pace"
  },
  {
    helper: "Tell us what support makes China feel easier.",
    label: "Language needs",
    name: "languageNeeds",
    placeholder: "English only, some Mandarin, translation help for meals"
  },
  {
    helper: "Avoid lists are useful; they make the route better.",
    label: "Things to avoid",
    name: "avoidances",
    placeholder: "Crowds, strenuous hikes, nightlife, shopping stops, spicy food",
    type: "textarea"
  },
  {
    helper: "Describe only the practical adjustment needed. Do not share diagnoses, identity documents, or payment details.",
    label: "Important arrangements",
    name: "sensitiveNotes",
    placeholder: "Step-free access, more rest stops, dietary needs, or discretion for work calls",
    type: "textarea"
  }
];

const hostDetails: DetailField[] = [
  { label: "City / region", name: "cityRegion", placeholder: "Shanghai, Taiyuan, Dengfeng, Huangshan" },
  { label: "Languages", name: "languages", placeholder: "Mandarin, English, local dialect, French" },
  {
    helper: "Specific local worlds are more useful than broad claims.",
    label: "Areas of local knowledge",
    name: "knowledgeAreas",
    placeholder: "Food, architecture, Buddhist culture, business rhythm, old neighborhoods",
    type: "textarea"
  },
  {
    label: "Availability",
    name: "availability",
    options: ["Occasional hosting", "Weekend or evening hosting", "Specialist-only hosting", "Route-building role", "Not sure yet"],
    type: "select"
  },
  { label: "Host style", name: "hostStyle", placeholder: "Quiet, scholarly, practical, food-led, executive-friendly" },
  {
    label: "Relevant background",
    name: "background",
    placeholder: "Work, study, hosting, research, hospitality, or lived local experience",
    type: "textarea"
  },
  {
    helper: "Boundaries protect both sides.",
    label: "Boundaries / what you do not want to do",
    name: "boundaries",
    placeholder: "No nightlife, no driving, no 24/7 availability, specialist-only",
    type: "textarea"
  },
  { label: "Why you want to host", name: "motivation", placeholder: "What kind of traveler or place would you like to help interpret?", type: "textarea" }
];

const partnerDetails: DetailField[] = [
  { label: "Organization", name: "organization", placeholder: "Company, studio, institution, or independent" },
  { label: "City / region", name: "cityRegion", placeholder: "Where the relationship would be based" },
  {
    label: "Partnership type",
    name: "partnershipType",
    options: ["Local route partner", "Hospitality partner", "Cultural institution", "Education / research", "Brand or private client work", "Not sure yet"],
    type: "select"
  },
  { label: "Local network", name: "localNetwork", placeholder: "Hosts, restaurants, transport, cultural spaces, specialists, hotels", type: "textarea" },
  { label: "Route or collaboration idea", name: "chapterIdea", placeholder: "What kind of local access, route, or client need could you support?", type: "textarea" },
  { label: "Operational role", name: "operationalRole", placeholder: "Sourcing, hosting, coordination, hospitality, specialist access" },
  { label: "Notes", name: "notes", placeholder: "Anything we should understand before a conversation", type: "textarea" }
];

const travelerRepresentationDetails: DetailField[] = [
  {
    helper: "A trusted representative is welcome to begin the review.",
    label: "Inquiry made by",
    name: "inquiryMadeBy",
    options: [
      "Trusted representative",
      "Family member",
      "Executive or personal assistant",
      "Family office",
      "Travel adviser",
      "Other trusted representative"
    ],
    type: "select"
  },
  {
    helper: "Initials or a private reference are enough at first review.",
    label: "Traveler or principal",
    name: "travelerOrPrincipal",
    placeholder: "Name, initials, or private reference"
  }
];

const replyPreferenceDetails: DetailField[] = [
  {
    helper: "Email remains the default if you leave this open.",
    label: "Preferred reply",
    name: "preferredReply",
    options: [
      "Email",
      "WhatsApp",
      "WeChat",
      "Signal",
      "Phone call",
      "No preference"
    ],
    type: "select"
  },
  {
    helper: "Used only to continue this private inquiry.",
    label: "Reply details",
    name: "replyDetails",
    placeholder: "Number, username, time zone, or best call window"
  }
];

function detailsForIntent(intentType: LocalhostIntentType) {
  if (intentType === "host") return hostDetails;
  if (intentType === "partner") return partnerDetails;
  return travelerDetails;
}

function routeInterestLabel(routeContext?: LocalhostRouteContext) {
  return routeContext && routeContext !== "china-general" ? routeLabels[routeContext] : "";
}

function isFutureInterest(value: string) {
  return value === routeLabels.beijing || value === routeLabels.chengdu;
}

function initialDetails(routeContext?: LocalhostRouteContext): Record<string, string> {
  const label = routeInterestLabel(routeContext);
  return label ? { routeInterest: label } : {};
}

function submitLabel(intentType: LocalhostIntentType) {
  if (intentType === "host") return "Apply as a host";
  if (intentType === "partner") return "Start partner conversation";
  return "Request Private Route Review";
}

export function LocalhostIntakeForm({
  compact = false,
  contactHref,
  contextLocked = false,
  defaultMessage = "",
  embedded = false,
  initialRouteInterest,
  intentType = "traveler",
  routeContext: entryRouteContext,
  showRoleTabs = true,
  sourceLabel,
  sourcePage
}: LocalhostIntakeFormProps) {
  // Keep the server-rendered controls inert until the submit handler is ready.
  const hydrated = useSyncExternalStore(subscribeToHydration, () => true, () => false);
  const detailsPanelId = useId();
  const [activeIntent, setActiveIntent] = useState<LocalhostIntentType>(intentType);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [recoveryText, setRecoveryText] = useState("");
  const [errorDetail, setErrorDetail] = useState<string | null>(null);
  const [errorField, setErrorField] = useState<
    "email" | "name" | "shortNote" | null
  >(null);
  const [honeypot, setHoneypot] = useState("");
  const [isPending, startTransition] = useTransition();
  const [name, setName] = useState("");
  const [drafts, setDrafts] = useState<Record<LocalhostIntentType, RoleDraft>>(() => ({
    traveler: { shortNote: intentType === "traveler" ? defaultMessage : "", details: initialDetails(initialRouteInterest ?? entryRouteContext) },
    host: { shortNote: intentType === "host" ? defaultMessage : "", details: {} },
    partner: { shortNote: intentType === "partner" ? defaultMessage : "", details: {} }
  }));
  const [replyDetails, setReplyDetails] = useState<Record<string, string>>({});
  const [result, setResult] = useState<InquiryReceipt | null>(null);
  const [representativeInquiry, setRepresentativeInquiry] = useState(false);
  const [formOpenedAt] = useState(() => performance.now());
  const [validationAttempt, setValidationAttempt] = useState(0);
  const emailRef = useRef<HTMLInputElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const shortNoteRef = useRef<HTMLTextAreaElement>(null);
  const representativePathTracked = useRef(false);
  const trackedSteps = useRef(new Set<string>());
  const attempts = useRef<Partial<Record<LocalhostIntentType, DraftAttempt>>>({});

  const { shortNote, details } = drafts[activeIntent];
  const routeContext = activeIntent === "traveler" ? entryRouteContext : undefined;
  const noteOverLimit = shortNote.trim().length > inquiryTextLimits.shortNote;
  const optionalDetails = { ...details, ...replyDetails };
  const fields = useMemo(() => detailsForIntent(activeIntent), [activeIntent]);
  const routeLabel = routeInterestLabel(routeContext);
  // A choice in the private draft changes the prompts, never the page attribution.
  const selectedRoute = activeIntent === "traveler"
    ? namedRoutes.find((route) => routeLabels[route] === details.routeInterest)
    : undefined;
  const displayedRouteInterest = routeInterestLabel(selectedRoute);
  const futureRoute = isFutureInterest(displayedRouteInterest);
  const routeExample = selectedRoute && routeExamples[selectedRoute];
  const noteCopy = roleCopy[activeIntent];
  const optionalScope = noteCopy.detailScope;
  const canRepresentTraveler = showRoleTabs && activeIntent === "traveler" && !compact;
  const includesRepresentation = canRepresentTraveler && representativeInquiry;
  const activeDetailNames = new Set([
    ...fields.map((field) => field.name),
    ...replyPreferenceDetails.map((field) => field.name),
    ...(includesRepresentation ? travelerRepresentationDetails.map((field) => field.name) : [])
  ]);
  const hasVisibleDetailError = Boolean(errorDetail && (
    detailsOpen || (includesRepresentation &&
      travelerRepresentationDetails.some((field) => field.name === errorDetail))
  ));
  const receiptName = result?.summary?.name ?? name;
  const receiptEmail = result?.summary?.email ?? email;
  const receiptIntent = result?.summary?.intentType ?? activeIntent;
  const receiptRoute = result?.summary?.routeContext;
  const receiptRouteLabel = routeInterestLabel(receiptRoute ?? routeContext);

  useEffect(() => {
    if (result?.ok) resultRef.current?.focus();
  }, [result]);

  useEffect(() => {
    if (!error || isPending) return;
    if (errorField === "name") nameRef.current?.focus();
    else if (errorField === "email") emailRef.current?.focus();
    else if (errorField === "shortNote") shortNoteRef.current?.focus();
    else {
      const target = errorDetail && hasVisibleDetailError
        ? formRef.current?.elements.namedItem(errorDetail)
        : null;
      if (target instanceof HTMLElement) target.focus();
      else errorRef.current?.focus();
    }
  }, [error, errorField, errorDetail, hasVisibleDetailError, isPending, validationAttempt]);

  function trackStepOnce(step: "inquiry_focus" | "inquiry_input_start", form: HTMLFormElement) {
    const key = `${activeIntent}:${step}`;
    if (trackedSteps.current.has(key)) return;
    trackedSteps.current.add(key);
    trackLocalhostEvent(step, form);
  }

  function clearSubmissionFeedback() {
    setError("");
    setRecoveryText("");
    setErrorField(null);
    setErrorDetail(null);
    setResult(null);
  }

  function saveDetail(name: string, value: string) {
    if (replyPreferenceDetails.some((field) => field.name === name)) {
      setReplyDetails((current) => ({ ...current, [name]: value }));
    } else {
      updateDraft(activeIntent, (draft) => ({ ...draft, details: { ...draft.details, [name]: value } }));
    }
  }

  function updateDetail(name: string, value: string) {
    saveDetail(name, value);
    clearSubmissionFeedback();
  }

  function updateDraft(role: LocalhostIntentType, update: (draft: RoleDraft) => RoleDraft) {
    setDrafts((current) => ({ ...current, [role]: update(current[role]) }));
  }

  function updateRepresentativeInquiry(
    enabled: boolean,
    form?: HTMLFormElement | null
  ) {
    if (form) captureIntake(form);
    setRepresentativeInquiry(enabled);
    if (enabled) {
      updateDraft("traveler", (draft) => ({
        ...draft,
        details: { ...draft.details, inquiryMadeBy: draft.details.inquiryMadeBy ?? "Trusted representative" }
      }));
    }
    clearSubmissionFeedback();

    if (enabled && !representativePathTracked.current) {
      representativePathTracked.current = true;
      trackLocalhostEvent("representative_path_start", form || undefined);
    }
  }

  function captureDetails(form: HTMLFormElement) {
    const submittedDetails: Record<string, string> = {};
    for (const name of activeDetailNames) {
      const saved = optionalDetails[name] ?? "";
      const control = form.elements.namedItem(name);
      const editable = control instanceof HTMLInputElement ||
        control instanceof HTMLTextAreaElement || control instanceof HTMLSelectElement;
      // Folded fields and the locked route still use their saved draft values.
      const value = editable && !control.disabled ? control.value : saved;
      if (value !== saved) saveDetail(name, value);
      if (value.trim()) submittedDetails[name] = value;
    }
    return submittedDetails;
  }

  function showValidationError(
    message: string,
    field: "email" | "name" | "shortNote" | null,
    form: HTMLFormElement,
    detailKey?: string
  ) {
    setError(message);
    setErrorField(field);
    const activeDetail = !field && detailKey && activeDetailNames.has(detailKey) ? detailKey : null;
    setErrorDetail(activeDetail);
    if (activeDetail) setDetailsOpen(true);
    setValidationAttempt((attempt) => attempt + 1);
    trackLocalhostEvent("validation_error", form);
  }

  function showFormError(message: string, copy = "") {
    setError(message);
    setRecoveryText(copy);
    setErrorField(null);
    setErrorDetail(null);
    setValidationAttempt((attempt) => attempt + 1);
  }

  function showSubmissionError(form: HTMLFormElement, copy: string) {
    showFormError("We could not confirm receipt. Your details are still here. You can retry or check with us by email.", copy);
    trackLocalhostEvent("inquiry_error", form);
  }

  function captureIntake(form: HTMLFormElement) {
    // Autofill can change the visible inputs without updating React state.
    const submitted = {
      name: nameRef.current?.value ?? name,
      email: emailRef.current?.value ?? email,
      shortNote: shortNoteRef.current?.value ?? shortNote
    };
    if (submitted.name !== name) setName(submitted.name);
    if (submitted.email !== email) setEmail(submitted.email);
    if (submitted.shortNote !== shortNote) {
      updateDraft(activeIntent, (draft) => ({ ...draft, shortNote: submitted.shortNote }));
    }
    return { ...submitted, optionalDetails: captureDetails(form) };
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending || result?.ok) return;

    const form = event.currentTarget;
    const submitted = captureIntake(form);
    clearSubmissionFeedback();
    const validatedFields = readInquiryFields(submitted);
    if (!validatedFields.ok) {
      const { field, detailKey, message } = validatedFields.error;
      showValidationError(message, field === "details" ? null : field, form, detailKey);
      return;
    }

    const submittedFields = validatedFields.value;

    async function prepareAttempt(): Promise<DraftAttempt | undefined> {
      try {
        // Keep one digest per role, never a second copy of the submitted text.
        const { email, name, shortNote, optionalDetails } = submittedFields;
        const content = JSON.stringify([email, activeIntent, name, routeContext, shortNote, orderedInquiryDetails(optionalDetails)]);
        const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(content));
        const digest = Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("");
        const previous = attempts.current[activeIntent];
        const now = Date.now();
        if (previous?.digest === digest && now >= previous.retry.preparedAt &&
            now - previous.retry.preparedAt < inquiryRetryWindowMs) {
          return previous;
        }
        const next = { digest, retry: { nonce: crypto.randomUUID(), preparedAt: now }, sourcePage, sourceLabel };
        attempts.current[activeIntent] = next;
        return next;
      } catch {
        // A browser without Web Crypto can still use the original server guard.
        return undefined;
      }
    }

    function buildRecoveryText() {
      const { name, email, shortNote, optionalDetails } = submittedFields;
      const details = [...fields, ...travelerRepresentationDetails, ...replyPreferenceDetails]
        .flatMap(({ label, name }) => optionalDetails[name] ? [`${label}: ${optionalDetails[name]}`] : []);
      return [
        "Localhost inquiry",
        "An earlier form attempt was not confirmed.",
        `Inquiry type: ${activeIntent}`,
        `Name: ${name}`,
        `Reply email: ${email}`,
        ...(routeLabel && !optionalDetails.routeInterest ? [`Route interest: ${routeLabel}`] : []),
        "",
        shortNote,
        ...(details.length ? ["", "Additional details:", ...details] : [])
      ].join("\n");
    }

    // Some browser autofill tools update fields without a change event.
    trackStepOnce("inquiry_input_start", form);
    trackLocalhostEvent("inquiry_submit_attempt", form);

    startTransition(async () => {
      try {
        const attempt = await prepareAttempt();
        const response = await submitLocalhostInquiry({
          email: submittedFields.email,
          formElapsedMs: performance.now() - formOpenedAt,
          honeypot,
          intentType: activeIntent,
          name: submittedFields.name,
          optionalDetails: submittedFields.optionalDetails,
          routeContext,
          retry: attempt?.retry,
          sessionId: getAnonymousSessionId(),
          shortNote: submittedFields.shortNote,
          sourceLabel: attempt ? attempt.sourceLabel : sourceLabel,
          sourcePage: attempt ? attempt.sourcePage : sourcePage
        });

        if (!response.ok) {
          if (response.fieldError) {
            const { field, detailKey } = response.fieldError;
            showValidationError(response.message, field === "details" ? null : field, form, detailKey);
            return;
          }
          showFormError(response.message, response.errorCode === "delivery_unconfigured" ? buildRecoveryText() : "");
          return;
        }

        if (!response.inquiryId || !["email", "duplicate", "mailto"].includes(response.delivery) || (
          response.delivery === "mailto" && (!response.mailtoHref?.startsWith("mailto:") ||
            !response.preparedEmail?.body || !response.preparedEmail?.subject)
        )) {
          showSubmissionError(form, buildRecoveryText());
          return;
        }

        const selectedInterest = submittedFields.optionalDetails.routeInterest;
        setResult({
          ...response,
          submittedRouteInterest: activeIntent === "traveler" && namedRouteInterests.includes(selectedInterest)
            ? selectedInterest
            : undefined
        });
        if (response.delivery === "duplicate") {
          trackLocalhostEvent("inquiry_duplicate", form);
        } else if (response.delivery === "mailto") {
          trackLocalhostEvent("mailto_fallback", form);
        } else if (response.delivery === "email") {
          trackLocalhostEvent("inquiry_sent", form);
        }
      } catch {
        showSubmissionError(form, buildRecoveryText());
      }
    });
  }

  const submitButton = (
    <button
      className="button button--dark"
      disabled={!hydrated || isPending || Boolean(result?.ok)}
      type="submit"
    >
      {isPending
        ? "Preparing..."
        : result?.ok
          ? result.delivery === "mailto"
            ? "Email draft ready"
            : "Inquiry submitted"
          : submitLabel(activeIntent)}
    </button>
  );

  return (
    <form
      aria-label="Localhost private inquiry"
      aria-busy={isPending}
      className={`localhost-intake-form${compact ? " localhost-intake-form--compact" : ""}${
        embedded ? " localhost-intake-form--embedded" : ""
      }`}
      data-inquiry-form="true"
      data-representation-options="optional"
      data-reply-preference="optional"
      data-track-intent={activeIntent}
      data-track-route={routeContext}
      data-track-source={sourceLabel || sourcePage || "private_inquiry"}
      aria-describedby={error ? "inquiry-error" : undefined}
      inert={!hydrated}
      method="post"
      noValidate
      onFocus={(event) => {
        if (isInquiryField(event.target)) trackStepOnce("inquiry_focus", event.currentTarget);
      }}
      onChange={(event) => {
        if (isInquiryField(event.target) && event.target.value.trim()) {
          trackStepOnce("inquiry_input_start", event.currentTarget);
        }
      }}
      onSubmit={handleSubmit}
      ref={formRef}
    >
      <h2 className="visually-hidden">Private inquiry details</h2>
      {showRoleTabs && !contextLocked ? (
        <fieldset className="role-tabs">
          <legend className="visually-hidden">I am a</legend>
          <div>
            {(["traveler", "host", "partner"] as const).map((role) => (
              <button
                aria-pressed={activeIntent === role}
                className="role-tab"
                disabled={isPending}
                key={role}
                onClick={(event) => {
                  if (role === activeIntent) return;
                  if (event.currentTarget.form) captureIntake(event.currentTarget.form);
                  setActiveIntent(role);
                  clearSubmissionFeedback();
                }}
                type="button"
              >
                {role.charAt(0).toUpperCase() + role.slice(1)}
              </button>
            ))}
          </div>
        </fieldset>
      ) : null}
      {displayedRouteInterest ? (
        <div className="context-card context-card--compact" aria-label="Route interest">
          <span>Route interest</span>
          <strong>{displayedRouteInterest}</strong>
        </div>
      ) : null}

      <input
        aria-hidden="true"
        autoComplete="off"
        className="intake-honeypot"
        disabled={isPending}
        name="companyWebsite"
        onChange={(event) => setHoneypot(event.target.value)}
        tabIndex={-1}
        type="text"
        value={honeypot}
      />

      <div className="intake-identity-grid">
        <label>
          <span>Name *</span>
          <input
            aria-describedby={errorField === "name" ? "inquiry-error" : undefined}
            aria-invalid={errorField === "name"}
            autoComplete="name"
            disabled={isPending}
            id="inquiry-name"
            name="name"
            onChange={(event) => {
              setName(event.target.value);
              clearSubmissionFeedback();
            }}
            placeholder="Your name"
            ref={nameRef}
            required
            type="text"
            value={name}
          />
          {errorField === "name" ? <InquiryFieldErrorText message={error} /> : null}
        </label>

        <label>
          <span>Email *</span>
          <input
            autoComplete="email"
            aria-describedby={errorField === "email" ? "inquiry-error" : undefined}
            aria-invalid={errorField === "email"}
            inputMode="email"
            disabled={isPending}
            id="inquiry-email"
            name="email"
            onChange={(event) => {
              setEmail(event.target.value);
              clearSubmissionFeedback();
            }}
            placeholder="you@site.com"
            ref={emailRef}
            required
            type="email"
            value={email}
          />
          {errorField === "email" ? <InquiryFieldErrorText message={error} /> : null}
        </label>
      </div>

      <label>
        <span id="short-note-label">{routeExample ? `What draws you to ${displayedRouteInterest}?` : noteCopy.label} *</span>
        <small id="short-note-privacy">{inquirySensitiveInformationWarning}</small>
        <textarea
          aria-describedby={errorField === "shortNote" ? "short-note-privacy short-note-hint inquiry-error" : "short-note-privacy short-note-hint"}
          aria-invalid={errorField === "shortNote"}
          aria-labelledby="short-note-label"
          disabled={isPending}
          id="inquiry-short-note"
          name="shortNote"
          onChange={(event) => {
            const value = event.target.value;
            updateDraft(activeIntent, (draft) => ({ ...draft, shortNote: value }));
            clearSubmissionFeedback();
          }}
          placeholder={routeExample ?? noteCopy.example}
          ref={shortNoteRef}
          required
          rows={compact ? 3 : 4}
          value={shortNote}
        />
        <small id="short-note-hint">
          {contextLocked && routeLabel
            ? "Your route is selected."
            : futureRoute
              ? futureRouteNotice
              : noteCopy.helper}{" "}
          <span aria-live="polite">
            {noteOverLimit
              ? `Over the ${shortNoteLimitLabel}-character limit.`
              : `${shortNoteLimitLabel} characters max.`}
          </span>
        </small>
        {errorField === "shortNote" ? <InquiryFieldErrorText message={error} /> : null}
      </label>

      <p className="privacy-boundary privacy-boundary--standalone">
        Private first review. Your note and reply details are not published or
        sent to site analytics.
      </p>

      {canRepresentTraveler ? (
        <div className="representative-intake">
          <label className="representative-toggle">
            <input
              checked={representativeInquiry}
              disabled={isPending}
              name="representativeInquiry"
              onChange={(event) =>
                updateRepresentativeInquiry(
                  event.currentTarget.checked,
                  event.currentTarget.form
                )
              }
              type="checkbox"
            />
            <span>I am arranging this on behalf of a traveler</span>
          </label>
          {includesRepresentation ? (
            <div className="representative-details">
              <p>
                Assistants, family offices, and trusted advisers can begin.
                A traveler&apos;s name is optional; initials or a private
                reference are enough.
              </p>
              <div className="optional-field-grid">
                {travelerRepresentationDetails.map((field) => (
                  <DetailFieldInput
                    disabled={isPending}
                    field={field}
                    error={errorDetail === field.name ? error : ""}
                    key={field.name}
                    onChange={updateDetail}
                    value={optionalDetails[field.name] || ""}
                  />
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="localhost-intake-actions">
        <div className="localhost-intake-submit">
          {submitButton}
          <p className="submission-assurance">
            No payment or booking at inquiry. A confirmed submission returns a
            private reference here; an unsent email draft is marked separately.
          </p>
        </div>
        {compact ? (
          <a
            className="text-link"
            href={buildInquiryHref({
              intentType: activeIntent,
              routeContext,
              sourceLabel,
              sourcePage
            })}
          >
            See full intake
          </a>
        ) : null}
      </div>

      <button
        aria-controls={detailsPanelId}
        aria-expanded={detailsOpen}
        className="optional-toggle"
        data-track-event="optional_details"
        disabled={isPending}
        onClick={(event) => {
          if (!result?.ok && event.currentTarget.form) captureIntake(event.currentTarget.form);
          setDetailsOpen((open) => !open);
        }}
        type="button"
      >
        {detailsOpen ? `Hide ${optionalScope} details` : `Add ${optionalScope} details — optional`}
      </button>

      <div className="optional-details" hidden={!detailsOpen} id={detailsPanelId}>
        {detailsOpen ? <>
          <p>Fill only what is easy now. The examples are prompts, not requirements.</p>
          <div className="optional-detail-steps">
            {activeIntent === "traveler" ? (
              <>
                <section>
                  <h3>Step 2: Route frame — optional</h3>
                  <div className="optional-field-grid">
                    {fields.slice(0, 7).map((field) => (
                      <DetailFieldInput
                        contextLocked={contextLocked}
                        disabled={isPending}
                        field={field}
                        error={errorDetail === field.name ? error : ""}
                        key={field.name}
                        onChange={updateDetail}
                        value={optionalDetails[field.name] || ""}
                      />
                    ))}
                  </div>
                </section>
                <section>
                  <h3>Step 3: Taste & comfort — optional</h3>
                  <div className="optional-field-grid">
                    {fields.slice(7, 11).map((field) => (
                      <DetailFieldInput
                        disabled={isPending}
                        field={field}
                        error={errorDetail === field.name ? error : ""}
                        key={field.name}
                        onChange={updateDetail}
                        value={optionalDetails[field.name] || ""}
                      />
                    ))}
                  </div>
                </section>
                <section>
                  <h3>Step 4: Host fit — optional</h3>
                  <div className="optional-field-grid">
                    {fields.slice(11).map((field) => (
                      <DetailFieldInput
                        disabled={isPending}
                        field={field}
                        error={errorDetail === field.name ? error : ""}
                        key={field.name}
                        onChange={updateDetail}
                        value={optionalDetails[field.name] || ""}
                      />
                    ))}
                  </div>
                </section>
              </>
            ) : (
              <section>
                <h3>{activeIntent === "host" ? "Host details — optional" : "Partnership details — optional"}</h3>
                <div className="optional-field-grid">
                  {fields.map((field) => (
                    <DetailFieldInput
                      disabled={isPending}
                      field={field}
                      error={errorDetail === field.name ? error : ""}
                      key={field.name}
                      onChange={updateDetail}
                      value={optionalDetails[field.name] || ""}
                    />
                  ))}
                </div>
              </section>
            )}
            <section>
              <h3>
                {activeIntent === "traveler"
                  ? "Step 5: Contact context — optional"
                  : "Reply preference — optional"}
              </h3>
              <div className="optional-field-grid">
                {replyPreferenceDetails.map((field) => (
                  <DetailFieldInput
                    disabled={isPending}
                    field={field}
                    error={errorDetail === field.name ? error : ""}
                    key={field.name}
                    onChange={updateDetail}
                    value={optionalDetails[field.name] || ""}
                  />
                ))}
              </div>
            </section>
          </div>
          <div className="localhost-intake-actions">
            {submitButton}
          </div>
        </> : null}
      </div>

      {error && !errorField && !hasVisibleDetailError ? (
        <div className="form-status form-status--error">
          <p id="inquiry-error" ref={errorRef} role="alert" tabIndex={-1}>
            {error}
            {recoveryText && contactHref ? (
              <>
                <br />
                <a className="text-link inquiry-error-contact" href={contactHref}>Email Localhost</a>
              </>
            ) : null}
          </p>
          {recoveryText ? <UnconfirmedInquiryText text={recoveryText} /> : null}
        </div>
      ) : null}

      {result?.ok ? (
        <div
          aria-label="Inquiry result"
          className={`form-status${result.delivery === "mailto" ? "" : " form-status--success"}`}
          ref={resultRef}
          role="region"
          tabIndex={-1}
        >
          <strong aria-live="polite" role="status">{result.message}</strong>
          <p>
            {receiptName} / {receiptIntent.charAt(0).toUpperCase() + receiptIntent.slice(1)} / {receiptEmail}
            {receiptRouteLabel ? ` / ${receiptRouteLabel}` : null}
          </p>
          {!receiptRouteLabel && receiptIntent === "traveler" && result.submittedRouteInterest ? (
            <p className="response-expectation">Route interest: {result.submittedRouteInterest}</p>
          ) : null}
          {result.inquiryId ? (
            <p className="inquiry-reference">Reference: {result.inquiryId}</p>
          ) : null}
          {result.responseWindow ? (
            <p className="response-expectation">
              {result.delivery === "mailto"
                ? `Expected reply window once we receive your email: ${result.responseWindow}.`
                : `Expected reply window once we receive your inquiry: ${result.responseWindow}.`}
            </p>
          ) : null}
          {optionalDetails.preferredReply ? (
            <p className="response-expectation">
              Preferred reply: {optionalDetails.preferredReply}
            </p>
          ) : null}
          {result.delivery === "mailto" ? (
            <>
              <PreparedInquiryEmail
                draft={result.preparedEmail}
                mailtoHref={result.mailtoHref}
              />
              {result.contactEmail ? <p className="contact-copy">Direct contact: {result.contactEmail}</p> : null}
            </>
          ) : null}
        </div>
      ) : null}

    </form>
  );
}

function useInquiryCopy(text: string, copiedMessage: string) {
  const [copyMessage, setCopyMessage] = useState("");
  const previewRef = useRef<HTMLDetailsElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);

  async function copyInquiry() {
    try {
      await navigator.clipboard.writeText(text);
      setCopyMessage(copiedMessage);
    } catch {
      if (previewRef.current) previewRef.current.open = true;
      textRef.current?.focus();
      textRef.current?.select();
      setCopyMessage("Automatic copying is unavailable. Your email text is selected below.");
    }
  }

  return { copyInquiry, copyMessage, previewRef, textRef };
}

function UnconfirmedInquiryText({ text }: { text: string }) {
  const { copyInquiry, copyMessage, previewRef, textRef } =
    useInquiryCopy(text, "Inquiry text copied. Copying does not send an email.");

  return (
    <div className="inquiry-email-recovery">
      <div className="inline-actions">
        <button className="text-button" onClick={copyInquiry} type="button">Copy inquiry text</button>
      </div>
      <details ref={previewRef}>
        <summary>Review inquiry text</summary>
        <label>
          <span>Inquiry text to copy</span>
          <textarea readOnly ref={textRef} rows={8} value={text} />
        </label>
      </details>
      {copyMessage ? <p aria-live="polite">{copyMessage}</p> : null}
    </div>
  );
}

function PreparedInquiryEmail({
  draft,
  mailtoHref
}: {
  draft: { body: string; subject: string };
  mailtoHref: string;
}) {
  const draftId = useId();
  const requiresPaste = !new URL(mailtoHref).searchParams.has("body");
  const emailText = requiresPaste ? draft.body : `Subject: ${draft.subject}\n\n${draft.body}`;
  const { copyInquiry, copyMessage, previewRef, textRef } = useInquiryCopy(emailText, requiresPaste
    ? "Email body copied. Paste it into your email before sending."
    : "Inquiry copied. Copying does not send the email.");

  return (
    <div className="inquiry-email-recovery">
      {requiresPaste ? <p>Copy the full email body, then open your email app and paste it before sending.</p> : null}
      <div className="inline-actions">
        {!requiresPaste ? <a className="text-link" href={mailtoHref}>Open prepared email</a> : null}
        <button className="text-button" onClick={copyInquiry} type="button">
          {requiresPaste ? "Copy email body" : "Copy inquiry"}
        </button>
        {requiresPaste ? <a className="text-link" href={mailtoHref}>Open email app</a> : null}
      </div>
      <details ref={previewRef}>
        <summary>Review email text</summary>
        {requiresPaste ? <p>Subject: {draft.subject}</p> : null}
        <label htmlFor={draftId}>
          <span>{requiresPaste ? "Prepared email body" : "Prepared email"}</span>
          <textarea id={draftId} readOnly ref={textRef} rows={8} value={emailText} />
        </label>
      </details>
      {copyMessage ? <p aria-live="polite">{copyMessage}</p> : null}
    </div>
  );
}

function InquiryFieldErrorText({ message }: { message: string }) {
  return <small className="field-error" id="inquiry-error" role="alert">{message}</small>;
}

function DetailFieldInput({
  contextLocked = false,
  disabled = false,
  field,
  error = "",
  onChange,
  value
}: {
  contextLocked?: boolean;
  disabled?: boolean;
  field: DetailField;
  error?: string;
  onChange: (name: string, value: string) => void;
  value: string;
}) {
  const id = useId();
  const labelId = `${id}-label`;
  const helperId = `${id}-hint`;
  const controlDisabled = disabled || (contextLocked && field.name === "routeInterest");
  const helper = field.name === "routeInterest" && isFutureInterest(value)
    ? futureRouteNotice
    : field.helper;
  const accessibilityAttributes = {
    "aria-labelledby": labelId,
    "aria-invalid": Boolean(error),
    "aria-describedby": [helper && helperId, error && "inquiry-error"].filter(Boolean).join(" ") || undefined
  };

  return (
    <label>
      <span id={labelId}>{field.label}</span>
      {field.type === "select" ? (
        <select
          {...accessibilityAttributes}
          disabled={controlDisabled}
          name={field.name}
          onChange={(event) => onChange(field.name, event.target.value)}
          value={value}
        >
          <option value="">Select one if helpful</option>
          {field.options?.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      ) : field.type === "textarea" ? (
        <textarea
          {...accessibilityAttributes}
          disabled={controlDisabled}
          name={field.name}
          onChange={(event) => onChange(field.name, event.target.value)}
          placeholder={field.placeholder}
          rows={3}
          value={value}
        />
      ) : (
        <input
          {...accessibilityAttributes}
          disabled={controlDisabled}
          name={field.name}
          onChange={(event) => onChange(field.name, event.target.value)}
          placeholder={field.placeholder}
          type="text"
          value={value}
        />
      )}
      {helper ? <small id={helperId}>{helper}</small> : null}
      {error ? <InquiryFieldErrorText message={error} /> : null}
    </label>
  );
}
