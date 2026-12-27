"use client";

import type { ComponentProps } from "react";
import { SpeedInsights as VercelSpeedInsights } from "@vercel/speed-insights/next";
import { filterPublicTelemetryEvent } from "./telemetryFilter";

export type SpeedInsightsBeforeSend = NonNullable<
  ComponentProps<typeof VercelSpeedInsights>["beforeSend"]
>;
export type SpeedInsightsBeforeSendEvent = Parameters<SpeedInsightsBeforeSend>[0];

export function filterSpeedInsightsEvent(
  event: SpeedInsightsBeforeSendEvent,
): SpeedInsightsBeforeSendEvent | null {
  const filtered = filterPublicTelemetryEvent(event);
  if (!filtered) {
    return null;
  }
  const pathname = new URL(filtered.url).pathname;
  return { ...filtered, route: pathname };
}

export function SpeedInsights() {
  return <VercelSpeedInsights beforeSend={filterSpeedInsightsEvent} />;
}
