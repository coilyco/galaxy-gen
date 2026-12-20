// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";

const envelopes: unknown[] = [];

// The real SDK, with the network swapped for a list.
vi.mock("@sentry/react", async (importOriginal) => {
  const real = await importOriginal<typeof import("@sentry/react")>();
  return {
    ...real,
    init: (options: Parameters<typeof real.init>[0]) =>
      real.init({
        ...options,
        transport: () => ({
          send: async (envelope: unknown) => {
            envelopes.push(envelope);
            return {};
          },
          flush: async () => true,
        }),
      }),
  };
});

const Sentry = await import("@sentry/react");
const { initCrashReporting } = await import("../../src/js/lib/crash");

const sent = (type: string) =>
  (envelopes as [unknown, [{ type: string }, unknown][]][])
    .flatMap(([, items]) => items)
    .filter(([header]) => header.type === type)
    .map(([, body]) => body);

describe("sentry", () => {
  window.history.replaceState(null, "", "/?search=query-marker#hash-marker");
  initCrashReporting("https://public@example.invalid/1");

  it("sends every crash, with no per-minute cap", async () => {
    for (let i = 0; i < 60; i++) Sentry.captureException(new Error(`boom ${i}`));
    await Sentry.flush(2000);
    expect(sent("event")).toHaveLength(60);
  });

  it("traces with the user-data keys and query strings taken out", async () => {
    expect(Sentry.getClient().getIntegrationByName("BrowserTracing")).toBeDefined();
    Sentry.getActiveSpan()?.end();
    envelopes.length = 0;
    Sentry.addBreadcrumb({ category: "fetch", data: { url: "/b?input=crumb-marker" } });
    Sentry.startSpan({ name: "load", op: "pageload", forceTransaction: true }, () => {
      const attributes = { "http.url": "/a?input=url-marker", "http.query": "?q=param-marker" };
      Sentry.startSpan({ name: "GET /a?x=name-marker", attributes }, () => {});
      Sentry.startSpan({ name: "typed", attributes: { value: "value-marker" } }, () => {});
    });
    await Sentry.flush(2000);
    const traces = sent("transaction");
    expect(traces).toHaveLength(1);
    const dump = JSON.stringify(traces);
    for (const marker of ["query", "hash", "url", "param", "name", "value", "crumb"]) {
      expect(dump).not.toContain(`${marker}-marker`);
    }
    expect((traces[0] as { spans: unknown[] }).spans).toHaveLength(2);
  });
});
