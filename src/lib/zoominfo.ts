/**
 * ZoomInfo WebSights (zi-tag) only records the URL from the initial full page load.
 * Client-side React Router navigations never fire a new WebSights visit unless we
 * re-call InsertWebSightsScript with window.ZIPageurl set to the new URL.
 */

type ZiwsSession = {
  websiteId?: string;
  sessionId?: string;
  eventId?: string;
};

type ZitagApi = {
  InsertWebSightsScript?: (
    keys: { websiteId?: string },
    vtok?: string,
    evi?: boolean,
    sessionId?: string,
    eventId?: string,
  ) => void;
};

declare global {
  interface Window {
    ZIPageurl?: string;
    ZIWebsiteId?: string;
    zitag?: ZitagApi;
  }
}

function readZiwsSession(): ZiwsSession | null {
  try {
    const raw = sessionStorage.getItem("ziwsSession");
    if (!raw) return null;
    return JSON.parse(raw) as ZiwsSession;
  } catch {
    return null;
  }
}

function newEventId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function fireWebSightsPageView(): boolean {
  const session = readZiwsSession();
  const websiteId = window.ZIWebsiteId || session?.websiteId;
  const insert = window.zitag?.InsertWebSightsScript;
  if (!websiteId || !insert) return false;

  const sessionId =
    session?.sessionId || sessionStorage.getItem("ziwsSessionId") || undefined;

  insert({ websiteId }, undefined, undefined, sessionId, newEventId());
  return true;
}

/** Sync the URL ZoomInfo reads; used on first paint without re-firing. */
export function syncZoomInfoPageUrl(): void {
  if (typeof window === "undefined") return;
  window.ZIPageurl = window.location.href;
}

/**
 * Record a WebSights page visit for the current location (SPA route change).
 * Skips /admin. Retries briefly until zi-tag finishes its first entitlement load.
 */
export function trackZoomInfoPageView(): void {
  if (typeof window === "undefined") return;
  if (window.location.pathname.startsWith("/admin")) return;

  window.ZIPageurl = window.location.href;

  if (fireWebSightsPageView()) return;

  let tries = 20;
  const timer = window.setInterval(() => {
    tries -= 1;
    window.ZIPageurl = window.location.href;
    if (fireWebSightsPageView() || tries <= 0) {
      window.clearInterval(timer);
    }
  }, 300);
}
