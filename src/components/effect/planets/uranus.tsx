"use client";

import CelestialBody from "./CelestialBody";

export interface UranusProps {
  size?: number;
  rotationDuration?: number;
  axialTilt?: number;
  viewerPitch?: number;
  sunDirection?: readonly [number, number, number];
  paused?: boolean;
  interactive?: boolean;
  className?: string;
}

function Uranus({
  size = 60,
  rotationDuration = 46,
  axialTilt = 97.77,
  viewerPitch = 20,
  sunDirection,
  paused = false,
  interactive = false,
  className,
}: UranusProps) {
  return (
    <CelestialBody
      bodyKind="uranus"
      textureUrl={null}
      label="Rotating ringed ice giant Uranus"
      canvasId="uranus"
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

export default Uranus;
