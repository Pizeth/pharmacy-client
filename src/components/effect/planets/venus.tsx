"use client";

import CelestialBody from "./CelestialBody";

export interface VenusProps {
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

function Venus({
  size = 55,
  rotationDuration = 115,
  axialTilt = 2.64,
  viewerPitch = 6,
  initialLongitude = 0,
  sunDirection,
  paused = false,
  interactive = false,
  className,
}: VenusProps) {
  return (
    <CelestialBody
      bodyKind="venus"
      textureUrl={null}
      label="Rotating cloud-shrouded planet Venus"
      canvasId="venus"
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

export default Venus;
