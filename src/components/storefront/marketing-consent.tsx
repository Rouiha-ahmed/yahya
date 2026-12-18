"use client";

import { useState, useSyncExternalStore } from "react";
import { Cookie, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  MARKETING_CONSENT_EVENT,
  setMarketingConsent,
} from "@/features/analytics/client";

const CONSENT_KEY = "glow-marketing-consent-v1";

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(MARKETING_CONSENT_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(MARKETING_CONSENT_EVENT, callback);
  };
}

function getChoice() {
  try {
    const value = localStorage.getItem(CONSENT_KEY);
    return value === "granted" || value === "denied" ? value : null;
  } catch {
    return null;
  }
}

export function MarketingConsent() {
  const choice = useSyncExternalStore(subscribe, getChoice, () => undefined);
  const [open, setOpen] = useState(false);

  function choose(granted: boolean) {
    setOpen(false);
    setMarketingConsent(granted);
  }

  if (choice === undefined) return null;
  const showPanel = choice === null || open;
  return (
    <>
      {showPanel && (
        <section
          aria-label="Préférences de confidentialité"
          className="bg-card fixed right-4 bottom-4 left-4 z-50 mx-auto max-w-3xl rounded-2xl border p-5 shadow-2xl sm:right-6 sm:bottom-6 sm:left-6"
        >
          <div className="flex items-start gap-4">
            <span className="bg-primary/10 text-primary flex size-10 shrink-0 items-center justify-center rounded-xl">
              <Cookie className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-semibold">Vos préférences de cookies</h2>
                  <p className="text-muted-foreground mt-1 text-sm leading-6">
                    Avec votre accord, nous utilisons les pixels Meta et TikTok
                    pour mesurer les visites et les achats. Les cookies
                    nécessaires au panier restent toujours actifs.
                  </p>
                </div>
                {choice !== null && (
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Fermer les préférences"
                    className="text-muted-foreground hover:text-foreground"
                  >
                    <X className="size-5" />
                  </button>
                )}
              </div>
              <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => choose(false)}
                >
                  Refuser les cookies marketing
                </Button>
                <Button type="button" onClick={() => choose(true)}>
                  Accepter les cookies marketing
                </Button>
              </div>
            </div>
          </div>
        </section>
      )}
      {!showPanel && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="bg-card text-muted-foreground hover:text-foreground fixed bottom-4 left-4 z-40 flex h-10 items-center gap-2 rounded-full border px-3 text-xs font-semibold shadow-md"
        >
          <Cookie className="size-4" />
          Confidentialité
        </button>
      )}
    </>
  );
}
