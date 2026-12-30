"use client";

import CelestialBody from "./CelestialBody";

export interface SaturnProps {
  size?: number;
  rotationDuration?: number;
  axialTilt?: number;
  viewerPitch?: number;
  sunDirection?: readonly [number, number, number];
  paused?: boolean;
  interactive?: boolean;
  className?: string;
}

function Saturn({
  size = 25,
  rotationDuration = 65,
  axialTilt = 26.73,
  viewerPitch = 22,
  sunDirection,
  paused = false,
  interactive = false,
  className,
}: SaturnProps) {
  return (
    <CelestialBody
      bodyKind="saturn"
      textureUrl={null}
      label="Rotating ringed planet Saturn"
      canvasId="saturn"
      size={size}
      rotationDuration={rotationDuration}
      axialTilt={axialTilt}
      viewerPitch={viewerPitch}
      sunDirection={sunDirection}
      paused={paused}
      interactive={interactive}
      className={className}
    />
  );
}

export default Saturn;
