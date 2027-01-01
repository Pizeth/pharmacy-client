"use client";

import CelestialBody from "./CelestialBody";
import { PLANET_TEXTURE_URLS } from "./celestialRenderer";

export interface SunProps {
  size?: number;
  rotationDuration?: number;
  axialTilt?: number;
  viewerPitch?: number;
  paused?: boolean;
  interactive?: boolean;
  className?: string;
}

function Sun({
  size = 60,
  rotationDuration = 85,
  axialTilt = 7.25,
  viewerPitch = 4,
  paused = false,
  interactive = false,
  className,
}: SunProps) {
  return (
    <CelestialBody
      bodyKind="sun"
      textureUrl={PLANET_TEXTURE_URLS.sun}
      label="Glowing rotating Sun"
      canvasId="sun"
      size={size}
      rotationDuration={rotationDuration}
      axialTilt={axialTilt}
      viewerPitch={viewerPitch}
      paused={paused}
      interactive={interactive}
      className={className}
    />
  );
}

export default Sun;
