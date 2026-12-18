// @vitest-environment jsdom

import { beforeEach, describe, expect, it, vi } from "vitest";

beforeEach(() => {
  vi.resetModules();
  document.head.innerHTML = "";
  localStorage.clear();
  sessionStorage.clear();
  delete (window as Window & { fbq?: unknown }).fbq;
  delete (window as Window & { _fbq?: unknown })._fbq;
  delete (window as Window & { ttq?: unknown }).ttq;
});

describe("consent-gated analytics client", () => {
  it("does not load marketing scripts before consent", async () => {
    const analytics = await import("@/features/analytics/client");
    analytics.configureAnalytics({
      facebook: ["123456789012345"],
      tiktok: ["CABCDEFGHIJK12345678"],
    });
    analytics.applyMarketingConsent(false);
    analytics.trackPageView("/products");

    expect(document.querySelectorAll("script")).toHaveLength(0);
  });

  it("loads only official SDK hosts and suppresses duplicate purchase events", async () => {
    const analytics = await import("@/features/analytics/client");
    analytics.configureAnalytics({
      facebook: ["123456789012345"],
      tiktok: ["CABCDEFGHIJK12345678"],
    });
    analytics.applyMarketingConsent(true);
    const purchase = {
      currency: "MAD",
      value: 249,
      items: [
        {
          id: "product-1",
          name: "Produit test",
          quantity: 1,
          unitPrice: 249,
        },
      ],
    };
    analytics.trackPurchase(purchase, "ORDER-001");
    analytics.trackPurchase(purchase, "ORDER-001");

    const sources = [...document.querySelectorAll("script")].map(
      (script) => script.src,
    );
    expect(sources).toContain(
      "https://connect.facebook.net/en_US/fbevents.js",
    );
    expect(
      sources.some((source) =>
        source.startsWith(
          "https://analytics.tiktok.com/i18n/pixel/events.js?",
        ),
      ),
    ).toBe(true);
    const queue = (
      window as Window & { fbq?: { queue?: unknown[][] } }
    ).fbq?.queue;
    const purchaseCalls = queue?.filter(
      (call) => call[0] === "trackSingle" && call[2] === "Purchase",
    );
    expect(purchaseCalls).toHaveLength(1);
  });

  it("initializes and targets every configured pixel ID", async () => {
    const analytics = await import("@/features/analytics/client");
    analytics.configureAnalytics({
      facebook: ["123456789012345", "987654321098765"],
      tiktok: ["CABCDEFGHIJK12345678", "CZYXWVUTSRQ98765432"],
    });
    analytics.applyMarketingConsent(true);
    analytics.trackPageView("/products");

    const scripts = [...document.querySelectorAll("script")];
    expect(
      scripts.filter(
        (script) =>
          script.src === "https://connect.facebook.net/en_US/fbevents.js",
      ),
    ).toHaveLength(1);
    expect(
      scripts.filter((script) =>
        script.src.startsWith(
          "https://analytics.tiktok.com/i18n/pixel/events.js?",
        ),
      ),
    ).toHaveLength(2);

    const metaQueue = (
      window as Window & { fbq?: { queue?: unknown[][] } }
    ).fbq?.queue;
    expect(metaQueue?.filter((call) => call[0] === "init")).toEqual([
      ["init", "123456789012345"],
      ["init", "987654321098765"],
    ]);
    expect(
      metaQueue?.filter(
        (call) => call[0] === "trackSingle" && call[2] === "PageView",
      ),
    ).toHaveLength(2);

    const ttq = (
      window as Window & {
        ttq?: { _i?: Record<string, unknown[][]> };
      }
    ).ttq;
    expect(ttq?._i?.["CABCDEFGHIJK12345678"]).toContainEqual(["page"]);
    expect(ttq?._i?.["CZYXWVUTSRQ98765432"]).toContainEqual(["page"]);
  });

  it("maps the required commerce events and their MAD values", async () => {
    const analytics = await import("@/features/analytics/client");
    analytics.configureAnalytics({
      facebook: ["123456789012345"],
      tiktok: ["CABCDEFGHIJK12345678"],
    });
    analytics.applyMarketingConsent(true);
    const event = {
      currency: "MAD",
      value: 249,
      items: [
        {
          id: "product-1",
          name: "Produit test",
          category: "Soin",
          quantity: 2,
          unitPrice: 124.5,
        },
      ],
    };

    analytics.trackPageView("/products/product-1");
    analytics.trackViewContent(event);
    analytics.trackSearch("produit");
    analytics.trackAddToCart(event);
    analytics.trackInitiateCheckout(event, "checkout-1");
    analytics.trackPurchase(event, "ORDER-002");

    const metaQueue = (
      window as Window & { fbq?: { queue?: unknown[][] } }
    ).fbq?.queue;
    const mappedEvents = metaQueue
      ?.filter((call) => call[0] === "trackSingle")
      .map((call) => call[2]);
    expect(mappedEvents).toEqual([
      "PageView",
      "ViewContent",
      "Search",
      "AddToCart",
      "InitiateCheckout",
      "Purchase",
    ]);
    const purchase = metaQueue?.find(
      (call) => call[0] === "trackSingle" && call[2] === "Purchase",
    );
    expect(purchase?.[3]).toMatchObject({
      content_ids: ["product-1"],
      currency: "MAD",
      value: 249,
      order_id: "ORDER-002",
    });

    const tiktokQueue = (
      window as Window & {
        ttq?: { _i?: Record<string, unknown[][]> };
      }
    ).ttq?._i?.["CABCDEFGHIJK12345678"];
    expect(
      tiktokQueue
        ?.filter((call) => call[0] === "track")
        .map((call) => call[1]),
    ).toEqual([
      "ViewContent",
      "Search",
      "AddToCart",
      "InitiateCheckout",
      "Purchase",
    ]);
  });

  it("revokes SDK consent and disables TikTok cookies", async () => {
    const analytics = await import("@/features/analytics/client");
    analytics.configureAnalytics({
      facebook: ["123456789012345"],
      tiktok: ["CABCDEFGHIJK12345678"],
    });
    analytics.applyMarketingConsent(true);
    analytics.applyMarketingConsent(false);

    const metaQueue = (
      window as Window & { fbq?: { queue?: unknown[][] } }
    ).fbq?.queue;
    expect(metaQueue).toContainEqual(["consent", "revoke"]);
    expect(window.ttq).toContainEqual(["disableCookie"]);
  });

  it("keeps purchase deduplication across refreshes and repeated visits", async () => {
    const purchase = {
      currency: "MAD",
      value: 249,
      items: [
        {
          id: "product-1",
          name: "Produit test",
          quantity: 1,
          unitPrice: 249,
        },
      ],
    };
    const first = await import("@/features/analytics/client");
    first.configureAnalytics({
      facebook: ["123456789012345"],
      tiktok: [],
    });
    first.applyMarketingConsent(true);
    first.trackPurchase(purchase, "ORDER-PERSISTENT");
    expect(
      localStorage.getItem("glow-analytics:purchase:ORDER-PERSISTENT"),
    ).toBe("1");

    document.head.innerHTML = "";
    delete (window as Window & { fbq?: unknown }).fbq;
    delete (window as Window & { _fbq?: unknown })._fbq;
    vi.resetModules();

    const afterReload = await import("@/features/analytics/client");
    afterReload.configureAnalytics({
      facebook: ["123456789012345"],
      tiktok: [],
    });
    afterReload.applyMarketingConsent(true);
    afterReload.trackPurchase(purchase, "ORDER-PERSISTENT");

    const queue = (
      window as Window & { fbq?: { queue?: unknown[][] } }
    ).fbq?.queue;
    expect(
      queue?.filter(
        (call) => call[0] === "trackSingle" && call[2] === "Purchase",
      ),
    ).toHaveLength(0);
  });
});
