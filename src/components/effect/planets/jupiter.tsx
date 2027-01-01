"use client";

import CelestialBody from "./CelestialBody";
import { PLANET_TEXTURE_URLS } from "./celestialRenderer";

export interface JupiterProps {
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

function Jupiter({
  size = 55,
  rotationDuration = 58,
  axialTilt = 3.13,
  viewerPitch = 4,
  initialLongitude = -105,
  sunDirection,
  paused = false,
  interactive = false,
  className,
}: JupiterProps) {
  return (
    <CelestialBody
      bodyKind="jupiter"
      textureUrl={PLANET_TEXTURE_URLS.jupiter}
      label="Rotating planet Jupiter"
      canvasId="jupiter"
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

export default Jupiter;
