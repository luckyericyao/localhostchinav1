// This identity is local to a mounted form. It must never enter analytics or storage.
export const inquiryRetryWindowMs = 15 * 60 * 1000;
// Allow for clock differences and transit near the end of the browser window.
const clockToleranceMs = 5 * 60 * 1000;
export type InquiryRetry = { nonce: string; preparedAt: number };

export function validInquiryRetry(value: unknown, now: number): value is InquiryRetry {
  if (!value || typeof value !== "object") return false;
  const { nonce, preparedAt } = value as Partial<InquiryRetry>;
  return typeof nonce === "string" && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(nonce) &&
    typeof preparedAt === "number" && Number.isSafeInteger(preparedAt) &&
    preparedAt <= now + clockToleranceMs && now - preparedAt < inquiryRetryWindowMs + clockToleranceMs;
}

export function orderedInquiryDetails(details: Record<string, string>) {
  return Object.entries(details).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
}
