"use client";

import CelestialBody from "./CelestialBody";

export interface MercuryProps {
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

function Mercury({
  size = 50,
  rotationDuration = 135,
  axialTilt = 0.03,
  viewerPitch = 6,
  initialLongitude = 18,
  sunDirection,
  paused = false,
  interactive = false,
  className,
}: MercuryProps) {
  return (
    <CelestialBody
      bodyKind="mercury"
      textureUrl={null}
      label="Rotating cratered planet Mercury"
      canvasId="mercury"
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

export default Mercury;
