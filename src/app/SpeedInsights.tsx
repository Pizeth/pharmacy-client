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
  return filterPublicTelemetryEvent(event);
}

export function SpeedInsights() {
  return <VercelSpeedInsights beforeSend={filterSpeedInsightsEvent} />;
}
