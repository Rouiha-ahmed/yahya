"use client";

export type AnalyticsItem = {
  id: string;
  name: string;
  category?: string;
  quantity: number;
  unitPrice: number;
};

export type CommerceEvent = {
  items: AnalyticsItem[];
  currency: string;
  value: number;
};

type MetaPixel = ((...args: unknown[]) => void) & {
  callMethod?: (...args: unknown[]) => void;
  queue?: unknown[][];
  push?: MetaPixel;
  loaded?: boolean;
  version?: string;
};

type TikTokQueue = unknown[][] & {
  _u?: string;
  _i?: Record<string, TikTokQueue>;
  _o?: Record<string, Record<string, unknown>>;
  _t?: Record<string, number>;
  instance: (pixelId: string) => TikTokQueue;
  page: (...args: unknown[]) => void;
  track: (...args: unknown[]) => void;
  enableCookie: () => void;
  disableCookie: () => void;
};

declare global {
  interface Window {
    fbq?: MetaPixel;
    _fbq?: MetaPixel;
    TiktokAnalyticsObject?: string;
    ttq?: TikTokQueue;
  }
}

const META_SCRIPT_ID = "glow-meta-pixel-sdk";
const TIKTOK_SCRIPT_PREFIX = "glow-tiktok-pixel-sdk-";
const CONSENT_KEY = "glow-marketing-consent-v1";
export const MARKETING_CONSENT_EVENT = "glow:marketing-consent";

let consentGranted = false;
let facebookPixelIds: string[] = [];
let tiktokPixelIds: string[] = [];
let lastPageView = "";
const initializedFacebook = new Set<string>();
const initializedTikTok = new Set<string>();
const recentEvents = new Map<string, number>();

function safely(callback: () => void) {
  try {
    callback();
  } catch {
    // Analytics must never affect the shopping or checkout experience.
  }
}

function metaQueue() {
  if (window.fbq) return window.fbq;
  const fbq: MetaPixel = (...args: unknown[]) => {
    if (fbq.callMethod) fbq.callMethod(...args);
    else (fbq.queue ??= []).push(args);
  };
  fbq.push = fbq;
  fbq.loaded = true;
  fbq.version = "2.0";
  fbq.queue = [];
  window.fbq = fbq;
  window._fbq = fbq;
  return fbq;
}

function loadMetaSdk() {
  const fbq = metaQueue();
  if (!document.getElementById(META_SCRIPT_ID)) {
    const script = document.createElement("script");
    script.id = META_SCRIPT_ID;
    script.async = true;
    script.src = "https://connect.facebook.net/en_US/fbevents.js";
    document.head.append(script);
  }
  return fbq;
}

function tiktokQueue() {
  if (window.ttq) return window.ttq;
  const queue = [] as unknown as TikTokQueue;
  const methods = [
    "page",
    "track",
    "identify",
    "instances",
    "debug",
    "on",
    "off",
    "once",
    "ready",
    "alias",
    "group",
    "enableCookie",
    "disableCookie",
  ] as const;
  const defer = (target: TikTokQueue, method: string) => {
    (target as unknown as Record<string, (...args: unknown[]) => void>)[
      method
    ] = (...args: unknown[]) => target.push([method, ...args]);
  };
  for (const method of methods) defer(queue, method);
  queue.instance = (pixelId: string) => {
    queue._i ??= {};
    const instance = (queue._i[pixelId] ??= [] as unknown as TikTokQueue);
    for (const method of methods) defer(instance, method);
    instance.instance = queue.instance;
    return instance;
  };
  window.TiktokAnalyticsObject = "ttq";
  window.ttq = queue;
  return queue;
}

function loadTikTokSdk(pixelId: string) {
  const ttq = tiktokQueue();
  const sdkUrl = "https://analytics.tiktok.com/i18n/pixel/events.js";
  ttq._i ??= {};
  ttq._i[pixelId] ??= [] as unknown as TikTokQueue;
  ttq._i[pixelId]._u = sdkUrl;
  ttq._t ??= {};
  ttq._t[pixelId] = Date.now();
  ttq._o ??= {};
  ttq._o[pixelId] = {};
  const scriptId = `${TIKTOK_SCRIPT_PREFIX}${pixelId}`;
  if (!document.getElementById(scriptId)) {
    const script = document.createElement("script");
    script.id = scriptId;
    script.async = true;
    script.src = `${sdkUrl}?sdkid=${encodeURIComponent(pixelId)}&lib=ttq`;
    document.head.append(script);
  }
  return ttq;
}

function initializePixels() {
  if (!consentGranted) return;
  for (const pixelId of facebookPixelIds) {
    if (initializedFacebook.has(pixelId)) continue;
    const fbq = loadMetaSdk();
    fbq("init", pixelId);
    fbq("consent", "grant");
    initializedFacebook.add(pixelId);
  }
  for (const pixelId of tiktokPixelIds) {
    if (initializedTikTok.has(pixelId)) continue;
    const ttq = loadTikTokSdk(pixelId);
    ttq.enableCookie();
    initializedTikTok.add(pixelId);
  }
}

function metaTrack(event: string, parameters?: Record<string, unknown>) {
  if (!window.fbq) return;
  for (const pixelId of facebookPixelIds) {
    window.fbq("trackSingle", pixelId, event, parameters ?? {});
  }
}

function tiktokTrack(event: string, parameters?: Record<string, unknown>) {
  if (!window.ttq) return;
  for (const pixelId of tiktokPixelIds) {
    window.ttq.instance(pixelId).track(event, parameters ?? {});
  }
}

function contents(items: AnalyticsItem[]) {
  return items.map((item) => ({
    content_id: item.id,
    content_name: item.name,
    quantity: item.quantity,
    price: item.unitPrice,
  }));
}

function commerceParameters(event: CommerceEvent) {
  const first = event.items[0];
  return {
    content_ids: event.items.map((item) => item.id),
    contents: contents(event.items),
    content_type: "product",
    content_name: event.items.length === 1 ? first?.name : undefined,
    content_category: event.items.length === 1 ? first?.category : undefined,
    description: event.items.length === 1 ? first?.name : undefined,
    quantity: event.items.reduce((sum, item) => sum + item.quantity, 0),
    num_items: event.items.reduce((sum, item) => sum + item.quantity, 0),
    currency: event.currency,
    value: event.value,
  };
}

function canTrack() {
  return (
    consentGranted && (facebookPixelIds.length > 0 || tiktokPixelIds.length > 0)
  );
}

function oncePerSession(key: string) {
  try {
    if (sessionStorage.getItem(key)) return false;
    sessionStorage.setItem(key, "1");
    return true;
  } catch {
    return true;
  }
}

function oncePersistently(key: string) {
  try {
    if (localStorage.getItem(key)) return false;
    localStorage.setItem(key, "1");
    return true;
  } catch {
    return oncePerSession(key);
  }
}

function isRecentDuplicate(key: string) {
  const now = Date.now();
  const previous = recentEvents.get(key) ?? 0;
  recentEvents.set(key, now);
  return now - previous < 1_500;
}

export function configureAnalytics(config: {
  facebook: string[];
  tiktok: string[];
}) {
  facebookPixelIds = [...new Set(config.facebook)];
  tiktokPixelIds = [...new Set(config.tiktok)];
}

export function readMarketingConsent() {
  try {
    return localStorage.getItem(CONSENT_KEY) === "granted";
  } catch {
    return false;
  }
}

export function setMarketingConsent(granted: boolean) {
  try {
    localStorage.setItem(CONSENT_KEY, granted ? "granted" : "denied");
  } catch {
    // Consent still applies to the current document when storage is blocked.
  }
  window.dispatchEvent(
    new CustomEvent(MARKETING_CONSENT_EVENT, { detail: { granted } }),
  );
}

export function applyMarketingConsent(granted: boolean) {
  consentGranted = granted;
  safely(() => {
    if (granted) {
      initializePixels();
      window.fbq?.("consent", "grant");
      window.ttq?.enableCookie();
    } else {
      window.fbq?.("consent", "revoke");
      window.ttq?.disableCookie();
      lastPageView = "";
    }
  });
}

export function trackPageView(route: string) {
  if (!canTrack() || lastPageView === route) return;
  lastPageView = route;
  safely(() => {
    initializePixels();
    metaTrack("PageView");
    for (const pixelId of tiktokPixelIds) {
      window.ttq?.instance(pixelId).page();
    }
  });
}

export function trackViewContent(event: CommerceEvent) {
  if (!canTrack()) return;
  const key = `view:${event.items.map((item) => item.id).join(",")}`;
  if (isRecentDuplicate(key)) return;
  safely(() => {
    const parameters = commerceParameters(event);
    metaTrack("ViewContent", parameters);
    tiktokTrack("ViewContent", parameters);
  });
}

export function trackSearch(searchString: string) {
  if (!canTrack() || !searchString.trim()) return;
  if (isRecentDuplicate(`search:${searchString.trim().toLowerCase()}`)) return;
  safely(() => {
    const parameters = { search_string: searchString.trim() };
    metaTrack("Search", parameters);
    tiktokTrack("Search", parameters);
  });
}

export function trackAddToCart(event: CommerceEvent) {
  if (!canTrack()) return;
  safely(() => {
    const parameters = commerceParameters(event);
    metaTrack("AddToCart", parameters);
    tiktokTrack("AddToCart", parameters);
  });
}

export function trackInitiateCheckout(
  event: CommerceEvent,
  checkoutId: string,
) {
  if (!canTrack()) return;
  if (!oncePerSession(`glow-analytics:checkout:${checkoutId}`)) return;
  safely(() => {
    const parameters = commerceParameters(event);
    metaTrack("InitiateCheckout", parameters);
    tiktokTrack("InitiateCheckout", parameters);
  });
}

export function trackPurchase(event: CommerceEvent, orderId: string) {
  if (!canTrack()) return;
  if (!oncePersistently(`glow-analytics:purchase:${orderId}`)) return;
  safely(() => {
    const parameters = { ...commerceParameters(event), order_id: orderId };
    metaTrack("Purchase", parameters);
    tiktokTrack("Purchase", parameters);
  });
}
