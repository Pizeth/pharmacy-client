"use client";

import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";

export function filterAnalyticsEvent(event: BeforeSendEvent): BeforeSendEvent | null {
  const url = new URL(event.url);
  if (url.pathname !== "/" && url.pathname !== "/hrd" && !url.pathname.startsWith("/hrd/")) {
    return null;
  }
  url.search = "";
  url.hash = "";
  return { ...event, url: url.href };
}

export function WebAnalytics() {
  return <Analytics beforeSend={filterAnalyticsEvent} />;
}
