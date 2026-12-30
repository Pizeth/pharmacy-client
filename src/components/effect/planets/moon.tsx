"use client";

import CelestialBody from "./CelestialBody";
import { PLANET_TEXTURE_URLS } from "./celestialRenderer";

export interface MoonProps {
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

function Moon({
  size = 45,
  rotationDuration = 120,
  axialTilt = 6.68,
  viewerPitch = 4,
  initialLongitude = -15,
  sunDirection,
  paused = false,
  interactive = false,
  className,
}: MoonProps) {
  return (
    <CelestialBody
      bodyKind="moon"
      textureUrl={PLANET_TEXTURE_URLS.moon}
      label="Rotating cratered Moon"
      canvasId="moon"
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

export default Moon;
