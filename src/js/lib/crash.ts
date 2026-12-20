// Sentry for uncaught errors, render crashes and page-load traces, with
// user-data keys scrubbed from both.
import * as Sentry from "@sentry/react";
import type { Breadcrumb, ErrorEvent, Event } from "@sentry/react";

const TRACES_SAMPLE_RATE = 1.0;
const SCRUBBED = "[Filtered]";

// Names that hold what a visitor typed or chose, rather than what the app did.
export const USER_DATA_KEYS = new Set([
  "value",
  "input",
  "text",
  "query",
  "search",
  "email",
  "password",
  "token",
  "authorization",
  "cookie",
]);

export function scrub(value: unknown, depth = 0): unknown {
  if (depth > 8 || value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map((item) => scrub(item, depth + 1));
  const out: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    out[key] = USER_DATA_KEYS.has(key.toLowerCase()) ? SCRUBBED : scrub(item, depth + 1);
  }
  return out;
}

// A query string or fragment on a URL holds what a visitor chose.
export function withoutQuery(value: unknown): unknown {
  if (typeof value !== "string" || !/^(https?:\/\/|\/)/.test(value)) return value;
  return value.split(/[?#]/)[0];
}

function scrubAttributes<T extends object>(data: T): T {
  const out = scrub(data) as Record<string, unknown>;
  for (const [key, item] of Object.entries(out)) {
    out[key] = /(^|\.)(query|fragment)$/.test(key) ? SCRUBBED : withoutQuery(item);
  }
  return out as T;
}

// Only the parts that can carry user data are scrubbed, so the exception stays readable.
function scrubEvent<T extends Event>(event: T): T {
  if (event.request) event.request = scrub(event.request) as ErrorEvent["request"];
  if (event.extra) event.extra = scrub(event.extra) as ErrorEvent["extra"];
  if (event.contexts) event.contexts = scrub(event.contexts) as ErrorEvent["contexts"];
  if (event.breadcrumbs) event.breadcrumbs = event.breadcrumbs.map(beforeBreadcrumb);
  return event;
}

export function beforeSend(event: ErrorEvent): ErrorEvent {
  return scrubEvent(event);
}

export function beforeSendTransaction<T extends Event>(event: T): T {
  scrubEvent(event);
  // A timing trace needs neither, and both repeat urls with their queries.
  delete event.breadcrumbs;
  delete event.request?.headers?.["Referer"];
  if (event.request?.url) event.request.url = withoutQuery(event.request.url) as string;
  if (event.request) delete event.request.query_string;
  const trace = event.contexts?.trace;
  if (trace?.data) trace.data = scrubAttributes(trace.data);
  for (const span of event.spans ?? []) {
    span.data = scrubAttributes(span.data ?? {});
    if (span.description) span.description = span.description.split("?")[0];
  }
  return event;
}

export function beforeBreadcrumb(crumb: Breadcrumb): Breadcrumb {
  return crumb.data ? { ...crumb, data: scrub(crumb.data) as Breadcrumb["data"] } : crumb;
}

export function initCrashReporting(dsn: string): boolean {
  if (!dsn) return false;
  try {
    // Default integrations stay on for annotation. None of them turns a handled
    // error or a console line into an event, and no replay is added.
    Sentry.init({
      dsn,
      sendDefaultPii: false,
      integrations: [Sentry.browserTracingIntegration()],
      tracesSampleRate: TRACES_SAMPLE_RATE,
      beforeSend,
      beforeSendTransaction,
      beforeBreadcrumb,
    });
    return true;
  } catch (error) {
    // The name only: a DSN parse error can carry the DSN.
    console.warn(`Sentry initialization failed (${(error as Error).name}); continuing`);
    return false;
  }
}

// React 19 root hook for render crashes. Errors a boundary catches are handled.
export const onUncaughtError = Sentry.reactErrorHandler();
