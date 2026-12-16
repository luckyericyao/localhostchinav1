# Conversion Operations

This document defines the first measurement and response workflow for Localhost China. It records targets and formulas without inventing performance results.

## Private review ledger

`pnpm inquiry:reviews` maintains an append-only metadata ledger at
`.local/inquiry-reviews.jsonl`, excluded from Git, with owner-only file
permissions. This is an operator-run local record, not a production database or
an automatically synchronized CRM. Import production log exports regularly and
keep the file on a restricted, backed-up operator machine. Nothing is sent by
these commands.

```bash
# Import a private JSON Lines export containing localhost_inquiry records.
pnpm inquiry:reviews import < /private/path/production-logs.jsonl
pnpm inquiry:reviews list
pnpm inquiry:reviews list --open
pnpm inquiry:reviews assign LH-2026-11-02-1234ABCD eric-yao 2026-11-02T02:30:00Z
pnpm inquiry:reviews receive LH-2026-11-02-1234ABCD 2026-11-02T03:00:00Z --channel provider
pnpm inquiry:reviews reply LH-2026-11-02-1234ABCD 2026-11-03T03:00:00Z
pnpm inquiry:reviews close LH-2026-11-02-1234ABCD
pnpm inquiry:reviews report
pnpm inquiry:reviews report --as-of 2026-11-02T04:00:00Z
```

The references and times above are examples, not production inquiries. The
ledger accepts only references, event times, delivery states, and reviewer
aliases; it does not retain names, traveler emails, notes, or message bodies.
The source export can contain private data: keep it outside the repository.
Never import arbitrary browser analytics as proof of delivery. Use an explicit
ISO time with a timezone when recording a past event. `report --as-of` includes
only events that occurred by its cutoff; it reconstructs event time from the
evidence now available, rather than saving a copy of what was known then.

Use `pnpm inquiry:reviews list --open` after each import and at least once
per working day. Check overdue replies first, then unconfigured delivery,
overdue inbox checks, upcoming replies, upcoming inbox checks, unsent drafts
and cases with a reply. Deadlines within a group come first in time order.
The full `list` retains closed records for reconciliation.

### Check for missing receipts

The first provider acceptance for a reference starts a one-working-day
deadline on the China calendar described below. Repeated acceptances and
reassignments keep the original deadline. A draft alone or an unconfigured
delivery has no inbox deadline. For each open, unconfirmed acceptance the
queue shows `providerAcceptedAt`, `inboxCheckDueAt`, elapsed wall-clock
`inboxWaitMinutes`, and `inboxCheckOverdue`. At the deadline, check the
mailbox and provider status for that reference. Assign a reviewer if needed.
Record `receive` only after verifying the actual message and its arrival time.
Leave unresolved cases visible until investigated. The CLI sends no reminders.

In `report`, `pendingInboxChecks` counts all open acceptances awaiting receipt.
`overdueInboxChecks` is the subset whose deadline has arrived as of the report
time. A verified receipt through any channel or closure clears the check.
Only a verified provider receipt counts toward confirmed direct delivery.
The separate `overdue` count still covers replies due two working days after
receipt. An unresolved acceptance does not enter the reply sample.

Commands sharing the same ledger path use a short-lived local lock. Repeated
and overlapping exports append each normalized record once. Use a trusted
local directory and a regular file owned by the operator with no group or other
access (normally `0600`). Linked, nonregular, or corrupt ledgers are rejected.
If a command is interrupted and leaves a lock, verify that the recorded process
and any other ledger command have stopped before clearing that lock. Keep
backups private; the command will not repair or overwrite damaged history.

New server events use JSON `kind=localhost_inquiry`, an ISO timestamp, and
the configured `LOCALHOST_REVIEW_OWNER` alias (default `eric-yao`). The accepted
provider reference remains in the operational source log. Import is idempotent;
queue state distinguishes awaiting inbox, unassigned, awaiting reply, replied,
and closed, with a derived next action. A delivery log's reviewer alias is a
routing default; it cannot overwrite an explicit assignment. Confirm actual
inbox receipt with `--channel provider` only when it matches provider acceptance
for that reference. Use `--channel manual` for a visitor-sent email, or omit the
channel if the receipt source cannot be verified. A legacy unknown channel can
be confirmed at its original receipt time; do not replace the first receipt or
reply. A substantive reply requires inbox receipt and assignment by its recorded
time. The tool never sends a message or treats closure as a reply.

Run `pnpm run inquiry:operations` to rehearse these states with synthetic data
in isolated ledgers. Keep rehearsal records separate from real operations.

Reply deadlines use China-local Monday-Friday working days, excluding dates
listed in `LOCALHOST_REVIEW_HOLIDAYS` (comma-separated YYYY-MM-DD). Keep this
calendar current; compensating weekend workdays are not modeled. Deadlines are
recalculated from actual inbox receipt, not an unsent draft. The reply-rate
denominator includes received inquiries whose target has elapsed or that already
have a reply; still-within-window inquiries are shown separately. Empty rates
are `null`. Provider acceptance, confirmed direct inbox delivery, manual receipt,
unverified channels, and fallback are reported separately. The direct-delivery
fraction is observed confirmed provider receipts over valid imported references;
missing evidence cannot establish whether a message actually arrived. These
records do not establish the 95%/90% targets until an actual, complete review
period is imported and reconciled.

## Public identity

The owner approved Eric Yao and `yaohaohui2014@hotmail.com` as the public point
of contact on 2026-11-02. These appear in About, Trust, and Inquiry and provide
the default public email fallback. Optional `LOCALHOST_OPERATOR_NAME`,
`LOCALHOST_OPERATOR_BIO`, and `LOCALHOST_CONTACT_EMAIL` overrides must contain
approved facts. No biography, credentials, portrait, client case, or scouting
record is invented. Independently licensed route photographs are credited as
place references, not Localhost work records. A mailto fallback remains an
unsent draft until the visitor sends it.

## Inquiry delivery

Every valid inquiry receives an `LH-YYYY-MM-DD-XXXXXXXX` reference. The reference is included in the direct email subject and body, and in the structured delivery log. After provider acceptance, the visitor sees a submission confirmation with that reference, not a claim of confirmed inbox receipt.

Name, email, role, and one sentence of intent are required before submission.
Route timing, comfort, food, transport, and host-fit details remain optional so
the first contact stays light while the reply can still address a real person.

Traveler-authored text is never silently cut to fit delivery. Shared client and
server validation accepts names up to 120 characters, email addresses up to 254,
first notes up to 1,200, and each optional detail up to 800. Additional fields
are limited to 32 distinct labels, each up to 80 characters. Oversized or
ambiguous content is rejected before delivery; the browser retains the original
text, displays a field-level error, and focuses the relevant control. A folded
optional section opens when its field needs attention. Only whitespace trimming
and email casing are normalized. Role changes retain separate in-memory notes
and details for each role, including traveler representation. Only the
selected role's draft, shared identity, and reply preferences are submitted.
Traveler representation is submitted only while the "on behalf of a traveler"
checkbox is checked; unchecking it hides those fields without erasing the
in-memory draft.
Draft content is not stored in the browser's persistent storage.

While a submission is in flight, intake controls are disabled and the form is
marked busy. A returned receipt uses the server's normalized submission summary,
not the live draft values. Once the response arrives, editing resumes; rejection
or network loss retains the complete draft for retry without claiming receipt.
Rejected requests and incomplete confirmations do not show a receipt or mark
valid fields as invalid. Only a recognized delivery result with a reference
can show a confirmation, and an unsent email requires a complete draft.
Editing clears the displayed result. Different validated content is a new
inquiry; an unchanged retry can reuse its existing reference.
Run `pnpm run inquiry:pending` to test these transitions with delayed, intercepted
responses. These fixtures do not prove real email delivery.

- `inquiry_delivery_success` — the configured Resend provider accepted the message.
- `inquiry_delivery_fallback` — direct delivery was unavailable, so the browser received a prepared `mailto:` link.
- `inquiry_error` — the client could not receive a submission result; the user sees a retry message and no delivery is claimed.
- `inquiry_duplicate` — the same normalized inquiry was already accepted during the duplicate window.
- `inquiry_rate_limited` — the warm-instance abuse guard rejected the request after the hourly threshold.

Manual recovery does not confirm receipt of the original request: a provider
timeout can have an uncertain outcome. Its email draft is explicitly unsent.
The site does not launch an email client automatically or claim that a prepared
draft was delivered. Short drafts can open with the body prefilled. When the
encoded link would exceed the site's 1,800-character budget, or the body
cannot be URL-encoded, the link includes only the address and subject. The
visitor copies and pastes the complete body.
The full draft remains available in a read-only preview independently of
mail-client URL handling. If clipboard access is unavailable, the preview opens
with its copyable text selected. This draft contains the normalized inquiry
fields, not internal response instructions, and is not persisted in browser
storage or analytics.

If a valid form attempt has no usable confirmation, visitors can open a
read-only copy of the attempted details beside the direct email link. The copy
button selects the text in the preview when clipboard access is unavailable.
The email link does not include inquiry text. This copy has no receipt
reference and does not count as a submitted inquiry.
Run `pnpm run inquiry:recovery` and `pnpm run inquiry:pending` locally to
exercise these states with submissions intercepted before they reach the backend.

The funnel report's provider acceptance rate is calculated as:

```text
unique accepted references / unique valid references with a delivery outcome
```

Report version 2 calls this `providerAcceptanceRate`, replacing
`directAcceptanceRate`. A reference is classified once: acceptance takes
precedence over a prepared draft, which takes precedence over unconfigured
delivery. `referencesWithMultipleOutcomes` flags overlap for reconciliation.
Unconfigured references remain in the denominator. This is provider acceptance,
not inbox delivery. The private ledger's `confirmedDirectDeliveryRate` requires
both provider acceptance and a confirmed provider-channel inbox receipt.
Reconcile all rates with the provider activity
log and receiving inbox; serverless memory is only a warm-instance guard, not a
durable database. Repeated references or prepared drafts must not inflate the
successful delivery count.

### Retry behavior

For each role, the open form keeps the last validated submission digest, a
random UUID, its preparation time and the original source in memory. A retry
of that submission within 15 minutes reuses these values. Edits to submitted
content, including optional fields, start a new attempt. Whitespace trimming,
email casing, optional field order and changing roles and back preserve the
original attempt. The UUID and digest stay out of analytics, browser storage,
recovery text and the public reference.

The server validates the UUID and timestamp with five minutes of clock
tolerance. It binds them to the normalized content, role and route. Workers
with the same deployment settings can reconstruct the same email, public
reference and full provider idempotency key, even after a lost response.
The public reference uses a short prefix of the server hash. The delivery
key uses the entire hash. Rate limits and operational timestamps still use
server time. The review deadline starts at verified inbox receipt.

Requests reaching separate workers may each call the provider and log an
outcome. Suppression of duplicate delivery across workers depends on the
provider honoring the key. Reconcile by reference and provider message ID.
This does not protect a separate manual email. Reloading the page, opening
another tab, or submitting after expiry can create another reference.

A warm instance can share an in-flight delivery or reuse a prior acceptance.
Older forms, missing Web Crypto and invalid retry metadata fall back to
the previous content-based warm-instance guard and reference-based provider
key. That fallback cannot coordinate a retry across workers. The caches are
bounded and keep no copy of the inquiry body after the request settles.

## Response SLA

The inquiry email carries the configured `LOCALHOST_RESPONSE_WINDOW` value and its inquiry reference. The response operator records the received timestamp and the first substantive reply timestamp in the inbox or CRM. The two-working-day rate is:

```text
valid inquiries with a substantive reply within two working days /
valid inquiries received in the review period
```

The product does not claim this target is met until the team has reviewed a real sample. The default expectation is `within two working days`.

The internal notification carries a first-response standard. The reviewer
should acknowledge one specific detail, offer one concrete next direction with
a reason, ask no more than three next questions, state what remains
unconfirmed, and share only the minimum necessary detail. This keeps the first
reply personal and useful without pretending that route scope or host
availability is already confirmed.

For each valid inquiry, the operator keeps a private review row: inquiry
reference, provider message reference, received time, assigned reviewer, first
substantive reply time, and next action. Keep personal notes in the existing
restricted inbox, not the analytics export. Provider acceptance, actual inbox
receipt, and a human response are separate checks. Do not publish a delivery
or response percentage until its denominator and review period are recorded.

The short-review submit action appears before optional details in both DOM and
visual order. Expanded details have a second action at their end in the same
form, using the same validation and pending state; there is no second intake or
automatic submission. Keyboard users can move from the final optional field
to the adjacent action without returning several screens upward.

Deployment blockers must not become invented public claims. The current
operator identity, public-contact DNS, sender-domain verification, actual
inbox receipt, and response SLA require separately verified operational
evidence. This release does not change those credentials or establish those
results, enable a paid service, or replace warm-instance guards with durable
cross-instance storage.

## Funnel baseline

Use the anonymous session ID with the following events. Never add names, email addresses, notes, passport details, or message bodies to analytics.

- Homepage to route view: distinct sessions with `route_view` after a `page_view` on `/`, divided by distinct eligible sessions with `page_view` on `/`.
- For route-to-inquiry conversion, divide sessions with a traveler `inquiry_input_start` after an active route view by all sessions with an active route view.
- For traveler acceptance, divide sessions with a traveler start followed by a server `inquiry_delivery_success` for that role and a valid reference by sessions with a traveler start. Inbox receipt needs separate evidence.
- Manual email recovery: sessions with `inquiry_delivery_fallback` are reported separately. A prepared `mailto:` is not a sent inquiry and must not enter the successful-submission numerator.
- Route selection source: `route_select` is emitted from homepage featured routes, the China route list, and the Routes comparison selector.
- Inquiry CTA source: `request_route` is emitted from the traveler-facing route, trust, how-it-works, and inquiry entry points with a source label.
- Four active route comparison: `Shanxi`, `Shaolin`, `Huizhou`, and `Shanghai` are the active route set; future chapters are excluded from the comparison denominator.

Shared header and footer inquiry links retain the current page path. On an
active route page they also preselect that route in the intake, including after
client-side navigation. Other pages open a general traveler review without
inventing a route. Only the path is included, not URL queries or fragments.
Run `pnpm run funnel:test` and `pnpm run funnel:check` to verify these handoffs
on desktop and mobile without submitting a real inquiry.

### Reading the input-based funnel

A focus on an editable field records `inquiry_focus`. The first nonblank
edit to a text field or selection from a list records `inquiry_input_start`.
The form tracks these steps once per role until it unmounts. Switching roles,
opening details, checking the representative option, and validation focus
cannot start an inquiry on their own. If autofill changed fields silently, a
validated submission records the missing start just before the submit attempt.
An input event alone cannot establish human intent or lead quality.

Report version 3 samples the first 100 distinct sessions with a recognized
page view marked `funnelVersion: 2`. The metric log schema remains version 1.
Only current records enter the sample, including visits without a start.
Earlier `inquiry_start` records tracked focus. The report excludes them,
unversioned records and inquiry steps without a recognized role from the
session funnel and counts those exclusions in `quality.excludedFunnelRecords`.
The delivery summary still covers unique server references from every role
and version across the export.

Use `inquiriesByIntent` to compare focus without input, starts, and subsequent
provider acceptance for travelers, hosts and partners. A single session can
appear under several roles, so keep the counts separate. A match requires the
same session and role, but separate drafts within that role are indistinguishable.
Keep the goals below fixed while reviewing the first 100 valid sessions.

The browser emits `page_view` on each navigation and uses the same opaque
session ID for route selection, inquiry start, and submission. The server
validates this ID and includes it in delivery events so the accepted inquiry
can be joined to the preceding funnel steps. Names, email addresses, and notes
remain outside analytics. Sessions with missing IDs are reported separately;
do not group them as one visitor or include them in session conversion rates.

Without `POSTHOG_API_KEY`, these events are recorded in operational logs only.
An HTTP 200 from `/api/analytics` does not prove durable analytics storage.
Export and retain the relevant anonymous log period or configure the existing
analytics destination before claiming a measured 100-session baseline.

Each event now emits a single versioned `localhost_metric` JSON record with a
server timestamp and an explicit `client` or `server` origin. Browser requests
cannot set that origin or supply a delivery reference. Finite page, route,
source, and performance dimensions are applied before the browser data layer,
Web Analytics, server logging, and the existing analytics destination. The
automatic Web Analytics URL filter removes query strings and fragments and
drops unknown paths. Inquiry source-page parameters are also excluded from
operational logs. The shared browser referrer policy is `strict-origin`, so
inquiry URL parameters are not copied into analytics request headers either.

`pnpm funnel:report` reads a production JSON Lines export from stdin. It reports
chronological funnel steps, unique server acceptance and recovery references,
and data-quality gaps.
It accepts direct metric records or the Vercel CLI `message` envelope. Repeated
exports are deduplicated; source `smoke`, future routes, legacy unstructured
messages, and browser-claimed delivery outcomes do not count toward conversion.
Missing opaque session IDs remain unjoined rather than becoming one visitor.
No personal data or session/reference identifiers are copied into the report.

An empty denominator is reported as `null`, not a measured zero conversion
rate. Fewer than 100 observed sessions is `insufficient_sample`; even 100
requires traffic review before calling the sessions valid. Request log arrival
order, query limits, and retention can omit or reorder steps. A bounded export
does not provide ongoing storage or recover expired records. Retain exports
privately and use the platform's current retention limits when planning the
baseline; do not claim that this reporting command establishes persistence.

Provider acceptance and recovery events originate in the server action. The
public browser analytics endpoint rejects these event names; use the server
outcomes for the delivery numerator, rather than client-reported `inquiry_sent`.

- Homepage to route view: at least 25%.
- At least 15% of active route-view sessions reach a traveler start.
- At least 40% of traveler starts reach provider acceptance.

## Accessibility and performance review

The app includes a skip link, a single `main-content` target on every page, 44px primary controls, and anonymous `LCP`, `CLS`, and `INP` events when the browser supports the native PerformanceObserver entries. Run the production smoke check and a keyboard/browser audit on each release. Do not mark WCAG 2.2 AA or the mobile performance targets as met until a real audit records zero critical axe issues, complete keyboard traversal, and measured LCP, CLS, and INP values.

Use `pnpm vitals:report` on a private, bounded JSON Lines export. The report
uses only `web_vitals_v2`, separates each page and metric, and reports sample
and distinct-session counts without displaying identifiers. P75 appears only
after the internal floor of 25 distinct sessions for a bin. It remains an
observed distribution, not a validated mobile-only assessment. Missing
session IDs, insufficient samples, and historic attribution are not
reconstructed as performance evidence.
