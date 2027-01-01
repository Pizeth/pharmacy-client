"use client";

import CelestialBody from "./CelestialBody";
import { PLANET_TEXTURE_URLS } from "./celestialRenderer";

export interface MarsProps {
  size?: number;
  rotationDuration?: number;
  axialTilt?: number;
  viewerPitch?: number;
  initialLongitude?: number;
  sunDirection?: readonly [number, number, number];
  paused?: boolean;
  interactive?: boolean;
  className?: string;
}

function Mars({
  size = 50,
  rotationDuration = 92,
  axialTilt = 25.19,
  viewerPitch = 8,
  initialLongitude = 30,
  sunDirection,
  paused = false,
  interactive = false,
  className,
}: MarsProps) {
  return (
    <CelestialBody
      bodyKind="mars"
      textureUrl={PLANET_TEXTURE_URLS.mars}
      label="Rotating planet Mars"
      canvasId="mars"
      size={size}
      rotationDuration={rotationDuration}
      axialTilt={axialTilt}
      viewerPitch={viewerPitch}
      initialLongitude={initialLongitude}
      sunDirection={sunDirection}
      paused={paused}
      interactive={interactive}
      className={className}
    />
  );
}

export default Mars;
