"use client";

import { useEffect } from "react";
import {
  trackPurchase,
  trackSearch,
  trackViewContent,
  type CommerceEvent,
} from "@/features/analytics/client";

export function ProductViewEvent({ event }: { event: CommerceEvent }) {
  useEffect(() => trackViewContent(event), [event]);
  return null;
}

export function SearchEvent({ searchString }: { searchString: string }) {
  useEffect(() => trackSearch(searchString), [searchString]);
  return null;
}

export function PurchaseEvent({
  event,
  orderId,
}: {
  event: CommerceEvent;
  orderId: string;
}) {
  useEffect(() => trackPurchase(event, orderId), [event, orderId]);
  return null;
}
