"use client";

import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";
import { filterPublicTelemetryEvent } from "./telemetryFilter";

export function filterAnalyticsEvent(event: BeforeSendEvent): BeforeSendEvent | null {
  return filterPublicTelemetryEvent(event);
}

export function WebAnalytics() {
  return <Analytics beforeSend={filterAnalyticsEvent} />;
}
