import { normalizeMetricSessionId } from "../../lib/metricSession.ts";
import {
  currentFunnelVersion, metricIntents, normalizeFunnelVersion, normalizeMetricIntent,
  normalizeMetricInquiryId, normalizeMetricPath, normalizeMetricSource
} from "../../lib/metricDimensions.ts";
import { parseMetricRecord } from "./metric-log.mjs";

const browserEvents = new Set(["page_view", "route_view", "inquiry_focus", "inquiry_input_start", "inquiry_start"]);
const activeRoutes = new Map(["shanxi", "shaolin", "huizhou", "shanghai"].map((route) => [`/china/${route}`, route]));
const deliveryEvents = new Set(["inquiry_delivery_success", "inquiry_delivery_fallback", "inquiry_delivery_unconfigured"]);

function readRecord(line) {
  const parsed = parseMetricRecord(line);
  if (!parsed) return null;
  const { record, time } = parsed;
  const allowed = record.origin === "server" ? deliveryEvents : browserEvents;
  if (!allowed.has(record.event)) return null;
  return {
    event: record.event, time, origin: record.origin,
    funnelVersion: normalizeFunnelVersion(record.funnelVersion),
    intentType: normalizeMetricIntent(record.intentType),
    path: normalizeMetricPath(record.path), source: normalizeMetricSource(record.source),
    sessionId: normalizeMetricSessionId(record.sessionId),
    inquiryId: record.origin === "server" ? normalizeMetricInquiryId(record.inquiryId) : ""
  };
}

function rate(numerator, denominator, target) {
  return { numerator, denominator, rate: denominator ? numerator / denominator : null, target };
}

function firstTime(records, event, predicate = () => true, after = -Infinity) {
  return records.find((record) => record.event === event && record.time >= after && predicate(record))?.time;
}

export function buildFunnelReport(lines) {
  const sessions = new Map();
  const uniqueRecords = new Set();
  const outcomes = new Map();
  const quality = {
    inputLines: 0, supportedRecords: 0, ignoredLines: 0, duplicateRecords: 0, syntheticRecords: 0,
    recordsWithoutSession: 0, outcomesWithoutReference: 0, excludedFunnelRecords: 0
  };
  let earliest = Infinity, latest = -Infinity;
  for (const line of lines) {
    if (!line.trim()) continue;
    quality.inputLines += 1;
    const record = readRecord(line);
    if (!record) { quality.ignoredLines += 1; continue; }
    if (record.source === "smoke") { quality.syntheticRecords += 1; continue; }
    const key = JSON.stringify(record);
    if (uniqueRecords.has(key)) { quality.duplicateRecords += 1; continue; }
    uniqueRecords.add(key);
    quality.supportedRecords += 1;
    earliest = Math.min(earliest, record.time);
    latest = Math.max(latest, record.time);
    if (deliveryEvents.has(record.event)) {
      if (record.inquiryId) {
        if (!outcomes.has(record.inquiryId)) outcomes.set(record.inquiryId, new Set());
        outcomes.get(record.inquiryId).add(record.event);
      } else quality.outcomesWithoutReference += 1;
    }
    // Count all delivery references above, then select the current cohort before
    // taking the first 100 sessions. Never infer intent from a route or source.
    if (!record.sessionId) quality.recordsWithoutSession += 1;
    if (!record.funnelVersion || record.event === "inquiry_start" ||
        (record.event.startsWith("inquiry_") && !record.intentType)) {
      quality.excludedFunnelRecords += 1;
      continue;
    }
    if (!record.sessionId) continue;
    if (!sessions.has(record.sessionId)) sessions.set(record.sessionId, []);
    sessions.get(record.sessionId).push(record);
  }

  const observed = [...sessions.values()].map((records) => {
    records.sort((a, b) => a.time - b.time);
    return { records, enteredAt: firstTime(records, "page_view", (record) => Boolean(record.path)) };
  }).filter(({ enteredAt }) => enteredAt !== undefined).sort((a, b) => a.enteredAt - b.enteredAt);
  const sample = observed.slice(0, 100);
  let home = 0, homeToRoute = 0, routes = 0, routeToStart = 0;
  const inquiriesByIntent = Object.fromEntries(metricIntents.map((intent) => [intent, {
    focusOnlySessions: 0, startedSessions: 0, acceptedAfterStartSessions: 0
  }]));
  const routeViews = Object.fromEntries([...activeRoutes.values()].map((route) => [route, 0]));
  for (const { records } of sample) {
    const homeAt = firstTime(records, "page_view", (record) => record.path === "/");
    const routeAt = firstTime(records, "route_view", (record) => activeRoutes.has(record.path));
    if (homeAt !== undefined) {
      home += 1;
      if (firstTime(records, "route_view", (record) => activeRoutes.has(record.path), homeAt) !== undefined) homeToRoute += 1;
    }
    if (routeAt !== undefined) {
      routes += 1;
      if (firstTime(records, "inquiry_input_start", (record) => record.intentType === "traveler", routeAt) !== undefined) {
        routeToStart += 1;
      }
    }
    for (const intent of metricIntents) {
      const counts = inquiriesByIntent[intent];
      const forIntent = (record) => record.intentType === intent;
      const startAt = firstTime(records, "inquiry_input_start", forIntent);
      if (startAt === undefined) {
        if (firstTime(records, "inquiry_focus", forIntent) !== undefined) counts.focusOnlySessions += 1;
        continue;
      }
      counts.startedSessions += 1;
      const accepted = (record) => forIntent(record) && Boolean(record.inquiryId);
      if (firstTime(records, "inquiry_delivery_success", accepted, startAt) !== undefined) {
        counts.acceptedAfterStartSessions += 1;
      }
    }
    for (const path of new Set(records.filter((record) => record.event === "route_view" && activeRoutes.has(record.path)).map((record) => record.path))) {
      routeViews[activeRoutes.get(path)] += 1;
    }
  }
  const delivery = { validReferences: outcomes.size, accepted: 0, recoveryPrepared: 0, unconfigured: 0, referencesWithMultipleOutcomes: 0 };
  for (const observedOutcomes of outcomes.values()) {
    if (observedOutcomes.size > 1) delivery.referencesWithMultipleOutcomes += 1;
    if (observedOutcomes.has("inquiry_delivery_success")) delivery.accepted += 1;
    else if (observedOutcomes.has("inquiry_delivery_fallback")) delivery.recoveryPrepared += 1;
    else delivery.unconfigured += 1;
  }
  return {
    kind: "localhost_funnel_report", version: 3, funnelVersion: currentFunnelVersion,
    observedWindow: Number.isFinite(earliest) ? { from: new Date(earliest).toISOString(), to: new Date(latest).toISOString() } : null,
    quality,
    observedSessions: observed.length,
    sample: { target: 100, size: sample.length, status: sample.length < 100 ? "insufficient_sample" : "requires_traffic_review" },
    funnel: {
      homepageToRoute: rate(homeToRoute, home, 0.25),
      routeToInquiryStart: rate(routeToStart, routes, 0.15),
      inquiryStartToProviderAcceptance: rate(
        inquiriesByIntent.traveler.acceptedAfterStartSessions, inquiriesByIntent.traveler.startedSessions, 0.4
      )
    },
    inquiriesByIntent,
    routeViews,
    delivery: { ...delivery, providerAcceptanceRate: rate(delivery.accepted, delivery.validReferences, null) },
    limits: [
      "Inquiry conversion uses traveler input only. A session can appear under multiple roles in inquiriesByIntent.",
      "Older focus-based records are excluded from the session sample. Delivery totals include all roles and versions.",
      "This is an observed log sample, not proof of 100 valid human visitors or high-net-worth intent.",
      "Exports can omit earlier or later session steps because of log retention, query limits, and network arrival order.",
      "Provider acceptance does not prove inbox receipt or a human reply. Prepared email recovery is not a successful submission.",
      "Delivery counts summarize unique references across the export, not sessions in the 100-session sample.",
      "Historical unstructured logs are ignored rather than reconstructed into unsupported measurements."
    ]
  };
}
