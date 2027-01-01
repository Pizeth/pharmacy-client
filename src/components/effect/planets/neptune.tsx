"use client";

import CelestialBody from "./CelestialBody";

export interface NeptuneProps {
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

function Neptune({
  size = 55,
  rotationDuration = 68,
  axialTilt = 28.32,
  viewerPitch = 10,
  initialLongitude = -12,
  sunDirection,
  paused = false,
  interactive = false,
  className,
}: NeptuneProps) {
  return (
    <CelestialBody
      bodyKind="neptune"
      textureUrl={null}
      label="Rotating ice giant planet Neptune"
      canvasId="neptune"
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

export default Neptune;
