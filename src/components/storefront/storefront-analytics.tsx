"use client";

import { Suspense, useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import {
  applyMarketingConsent,
  configureAnalytics,
  MARKETING_CONSENT_EVENT,
  readMarketingConsent,
  trackPageView,
} from "@/features/analytics/client";
import { MarketingConsent } from "@/components/storefront/marketing-consent";

type Pixel = { platform: "FACEBOOK" | "TIKTOK"; pixelId: string };

function RouteTracker({ pixels }: { pixels: Pixel[] }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const query = searchParams.toString();
  const route = query ? `${pathname}?${query}` : pathname;

  useEffect(() => {
    configureAnalytics({
      facebook: pixels
        .filter((pixel) => pixel.platform === "FACEBOOK")
        .map((pixel) => pixel.pixelId),
      tiktok: pixels
        .filter((pixel) => pixel.platform === "TIKTOK")
        .map((pixel) => pixel.pixelId),
    });
    applyMarketingConsent(readMarketingConsent());
    const onConsent = (event: Event) => {
      const granted = (event as CustomEvent<{ granted: boolean }>).detail
        .granted;
      applyMarketingConsent(granted);
      if (granted) trackPageView(route);
    };
    window.addEventListener(MARKETING_CONSENT_EVENT, onConsent);
    return () => window.removeEventListener(MARKETING_CONSENT_EVENT, onConsent);
  }, [pixels, route]);

  useEffect(() => {
    trackPageView(route);
  }, [route]);

  return null;
}

export function StorefrontAnalytics({ pixels }: { pixels: Pixel[] }) {
  return (
    <>
      <Suspense fallback={null}>
        <RouteTracker pixels={pixels} />
      </Suspense>
      {pixels.length > 0 && <MarketingConsent />}
    </>
  );
}
