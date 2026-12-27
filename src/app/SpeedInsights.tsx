"use client";

import type { ComponentProps } from "react";
import { SpeedInsights as VercelSpeedInsights } from "@vercel/speed-insights/next";
import { sanitizePublicTelemetryUrl } from "./telemetryFilter";

export type SpeedInsightsBeforeSend = NonNullable<
  ComponentProps<typeof VercelSpeedInsights>["beforeSend"]
>;
export type SpeedInsightsBeforeSendEvent = Parameters<SpeedInsightsBeforeSend>[0];

export function filterSpeedInsightsEvent(
  event: SpeedInsightsBeforeSendEvent,
): SpeedInsightsBeforeSendEvent | null {
  const sanitized = sanitizePublicTelemetryUrl(event.url);
  if (!sanitized) {
    return null;
  }
  return { ...event, url: sanitized.href, route: sanitized.pathname };
}

export function SpeedInsights() {
  return <VercelSpeedInsights beforeSend={filterSpeedInsightsEvent} />;
}
