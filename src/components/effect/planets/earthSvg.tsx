"use client";

import { styled } from "@mui/material";
import { useEffect, useId, useRef } from "react";
import { EARTH_TEXTURE_URLS } from "./earthRenderer";
import { usePrefersReducedMotion } from "./usePrefersReducedMotion";

const PREFIX = "RazethPlanetEarthSvg";
const DEFAULT_SUN_DIRECTION: readonly [number, number, number] = [
  -0.78, 0.22, 0.58,
];

export interface EarthSvgProps {
  /** Overall stage max size in `vmin` units (responsively fits parent width so cards never clip). */
  size?: number;
  /** Full surface rotation period in seconds. */
  rotationDuration?: number;
  /** Cloud shell rotation period in seconds (slightly faster for atmospheric parallax). */
  cloudDuration?: number;
  /** Earth's axial obliquity in degrees (default 23.44°). */
  axialTilt?: number;
  /** Viewer latitude pitch in degrees (positive shifts view slightly northward to match WebGL). */
  viewerPitch?: number;
  /** Starting sub-camera longitude in degrees East (default 22°E). */
  initialLongitude?: number;
  /** View-space sun vector [x, y, z] (+X right, +Y up, +Z toward viewer). */
  sunDirection?: readonly [number, number, number];
  /** Pause SVG SMIL rotation animations without resetting position. */
  paused?: boolean;
  className?: string;
}

const Root = styled("div", {
  name: PREFIX,
  slot: "Root",
  shouldForwardProp: (prop: string) => prop !== "size",
  overridesResolver: (_props, styles) => styles.root,
})<{ size: number }>(({ size }) => ({
  display: "flex",
  flexDirection: "column",
  justifyContent: "center",
  alignItems: "center",
  width: "100%",
  maxWidth: `${size}vmin`,
  aspectRatio: "1 / 1",
  minHeight: "5vmin",
  position: "relative",
  overflow: "visible",
}));

const PlanetSvg = styled("svg", {
  name: PREFIX,
  slot: "Svg",
  overridesResolver: (_props, styles) => styles.svg,
})(() => ({
  display: "block",
  width: "100%",
  height: "100%",
  overflow: "visible",
  userSelect: "none",
}));

export interface SvgLightingGeometry {
  lx: number;
  ly: number;
  lz: number;
  sunAngleDeg: number;
  nightPathD: string;
  cityNightPathD: string;
  twilightArcD: string;
  specCx: number;
  specCy: number;
  specOpacity: number;
  subSolarCx: number;
  subSolarCy: number;
  shadowDx: number;
  shadowDy: number;
  atmoX1: number;
  atmoY1: number;
  atmoX2: number;
  atmoY2: number;
}

export function computeSvgLightingGeometry(
  sunDirection: readonly [number, number, number],
): SvgLightingGeometry {
  const len = Math.hypot(sunDirection[0], sunDirection[1], sunDirection[2]) || 1;
  const lx = sunDirection[0] / len;
  const ly = sunDirection[1] / len;
  const lz = sunDirection[2] / len;

  // In SVG screen coordinates, +Y points downward so projected sun is (lx, -ly)
  const sunAngleDeg = (Math.atan2(-ly, lx) * 180) / Math.PI;

  // Orthographic projection of the 3D great-circle terminator N·L = 0
  const terminatorRx = Math.max(0.05, 50 * Math.abs(lz));
  const terminatorSweep = lz >= 0 ? 1 : 0;

  // Night hemisphere path in sun-aligned coordinates (+X points toward Sun, -X into Night)
  const nightPathD = `M 50 0 A 50 50 0 0 0 50 100 A ${terminatorRx.toFixed(3)} 50 0 0 ${terminatorSweep} 50 0 Z`;

  // Signed post-sunset shift toward the night side (-X), handling the sign flip cleanly near lz = 0
  const signedOffset = (lz >= 0 ? -terminatorRx : terminatorRx) - 4.5;
  const cityRx = Math.max(0.05, Math.min(50, Math.abs(signedOffset)));
  const citySweep = signedOffset <= 0 ? 1 : 0;
  const cityNightPathD = `M 50 0 A 50 50 0 0 0 50 100 A ${cityRx.toFixed(3)} 50 0 0 ${citySweep} 50 0 Z`;

  // Open terminator arc stroked for subtle warm copper-amber twilight scattering
  const twilightArcD = `M 50 100 A ${terminatorRx.toFixed(3)} 50 0 0 ${terminatorSweep} 50 0`;

  // Exact Blinn-Phong half-vector H = normalize(L + (0, 0, 1)) for ocean specular glint
  const hxRaw = lx;
  const hyRaw = ly;
  const hzRaw = lz + 1;
  const hLen = Math.hypot(hxRaw, hyRaw, hzRaw) || 1;
  const specCx = 50 + (50 * hxRaw) / hLen;
  const specCy = 50 - (50 * hyRaw) / hLen;
  const specOpacity = Math.max(0, Math.min(1, (lz + 0.15) / 0.55));

  // Sub-solar point for soft cosine sunlit highlight / limb falloff
  const subSolarCx = 50 + 38 * lx;
  const subSolarCy = 50 - 38 * ly;

  // Cloud shadow offset opposite projected sun direction
  const shadowDx = -lx * 0.85;
  const shadowDy = ly * 0.85;

  // Sunlit directional gradient endpoints for Rayleigh atmosphere masking
  const atmoX1 = 50 + 54 * lx;
  const atmoY1 = 50 - 54 * ly;
  const atmoX2 = 50 - 54 * lx;
  const atmoY2 = 50 + 54 * ly;

  return {
    lx,
    ly,
    lz,
    sunAngleDeg,
    nightPathD,
    cityNightPathD,
    twilightArcD,
    specCx,
    specCy,
    specOpacity,
    subSolarCx,
    subSolarCy,
    shadowDx,
    shadowDy,
    atmoX1,
    atmoY1,
    atmoX2,
    atmoY2,
  };
}

interface EarthSvgIds {
  planetClip: string;
  sphereWarp: string;
  dayWarp: string;
  lightsWarp: string;
  dayPattern: string;
  cloudsPattern: string;
  oceanPattern: string;
  lightsPattern: string;
  oceanMask: string;
  cloudsMask: string;
  cloudShadowMask: string;
  terminatorBlur: string;
  twilightBlur: string;
  cityNightMask: string;
  sunAtmoGrad: string;
  sunAtmoMask: string;
  outerHaloGrad: string;
  innerAtmoGrad: string;
  oceanSpecGrad: string;
  limbShadeGrad: string;
}

interface ScrollingPatternProps {
  id: string;
  startX: number;
  pitchOffsetY: number;
  duration: number;
  href: string;
}

function ScrollingEquirectPattern({
  id,
  startX,
  pitchOffsetY,
  duration,
  href,
}: ScrollingPatternProps) {
  return (
    <pattern
      id={id}
      patternUnits="userSpaceOnUse"
      patternContentUnits="userSpaceOnUse"
      x={startX}
      y={pitchOffsetY}
      width="200"
      height="100"
    >
      {duration > 0 && (
        <animate
          attributeName="x"
          from={startX}
          to={startX + 200}
          dur={`${duration}s`}
          repeatCount="indefinite"
        />
      )}
      <image
        x="0"
        y="0"
        width="200"
        height="100"
        href={href}
        preserveAspectRatio="none"
      />
    </pattern>
  );
}

interface WarpedMaskProps {
  id: string;
  patternId: string;
  sphereWarpId: string;
  axialTilt: number;
  offsetX?: number;
  offsetY?: number;
}

function WarpedSphereMask({
  id,
  patternId,
  sphereWarpId,
  axialTilt,
  offsetX = 0,
  offsetY = 0,
}: WarpedMaskProps) {
  const transform =
    offsetX !== 0 || offsetY !== 0
      ? `translate(${offsetX.toFixed(2)}, ${offsetY.toFixed(2)}) rotate(${axialTilt}, 50, 50)`
      : `rotate(${axialTilt}, 50, 50)`;

  return (
    <mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
      <g transform={transform}>
        <rect
          x="0"
          y="0"
          width="100"
          height="100"
          fill={`url(#${patternId})`}
          filter={`url(#${sphereWarpId})`}
        />
      </g>
    </mask>
  );
}

interface EarthSvgDefsProps {
  ids: EarthSvgIds;
  geo: SvgLightingGeometry;
  axialTilt: number;
  dayStartX: number;
  cloudStartX: number;
  pitchOffsetY: number;
  rotationDuration: number;
  cloudDuration: number;
}

function EarthSvgDefs({
  ids,
  geo,
  axialTilt,
  dayStartX,
  cloudStartX,
  pitchOffsetY,
  rotationDuration,
  cloudDuration,
}: EarthSvgDefsProps) {
  return (
    <defs>
      <clipPath id={ids.planetClip}>
        <circle cx="50" cy="50" r="50" />
      </clipPath>

      {/* Pure-vector orthographic sphere projection filter for masks */}
      <filter
        id={ids.sphereWarp}
        x="0"
        y="0"
        width="100"
        height="100"
        filterUnits="userSpaceOnUse"
        primitiveUnits="userSpaceOnUse"
        colorInterpolationFilters="sRGB"
      >
        <feImage
          href={EARTH_TEXTURE_URLS.sphereDisplace}
          x="0"
          y="0"
          width="100"
          height="100"
          preserveAspectRatio="none"
          result="sphereMap"
        />
        <feDisplacementMap
          in="SourceGraphic"
          in2="sphereMap"
          scale="84"
          xChannelSelector="R"
          yChannelSelector="G"
        />
      </filter>

      {/* Single-pass sphere warp + NASA Blue Marble deep-ocean gamma contrast */}
      <filter
        id={ids.dayWarp}
        x="0"
        y="0"
        width="100"
        height="100"
        filterUnits="userSpaceOnUse"
        primitiveUnits="userSpaceOnUse"
        colorInterpolationFilters="sRGB"
      >
        <feImage
          href={EARTH_TEXTURE_URLS.sphereDisplace}
          x="0"
          y="0"
          width="100"
          height="100"
          preserveAspectRatio="none"
          result="sphereMap"
        />
        <feDisplacementMap
          in="SourceGraphic"
          in2="sphereMap"
          scale="84"
          xChannelSelector="R"
          yChannelSelector="G"
          result="warped"
        />
        <feComponentTransfer in="warped">
          <feFuncR type="gamma" amplitude="1.12" exponent="1.22" offset="0" />
          <feFuncG type="gamma" amplitude="1.12" exponent="1.20" offset="0" />
          <feFuncB type="gamma" amplitude="1.14" exponent="1.12" offset="0" />
        </feComponentTransfer>
      </filter>

      {/* Single-pass sphere warp + warm sodium-gold Black Marble city lights */}
      <filter
        id={ids.lightsWarp}
        x="0"
        y="0"
        width="100"
        height="100"
        filterUnits="userSpaceOnUse"
        primitiveUnits="userSpaceOnUse"
        colorInterpolationFilters="sRGB"
      >
        <feImage
          href={EARTH_TEXTURE_URLS.sphereDisplace}
          x="0"
          y="0"
          width="100"
          height="100"
          preserveAspectRatio="none"
          result="sphereMap"
        />
        <feDisplacementMap
          in="SourceGraphic"
          in2="sphereMap"
          scale="84"
          xChannelSelector="R"
          yChannelSelector="G"
          result="warpedLights"
        />
        <feColorMatrix
          in="warpedLights"
          type="matrix"
          values="2.65 0 0 0 -0.04  1.72 0 0 0 -0.03  0.68 0 0 0 -0.02  0 0 0 1 0"
          result="warmGold"
        />
        <feGaussianBlur in="warmGold" stdDeviation="0.35" result="bloom" />
        <feMerge>
          <feMergeNode in="bloom" />
          <feMergeNode in="warmGold" />
        </feMerge>
      </filter>

      <filter
        id={ids.terminatorBlur}
        x="-30%"
        y="-30%"
        width="160%"
        height="160%"
        colorInterpolationFilters="sRGB"
      >
        <feGaussianBlur stdDeviation="5.8" />
      </filter>
      <filter
        id={ids.twilightBlur}
        x="-30%"
        y="-30%"
        width="160%"
        height="160%"
        colorInterpolationFilters="sRGB"
      >
        <feGaussianBlur stdDeviation="3.0" />
      </filter>

      <ScrollingEquirectPattern
        id={ids.dayPattern}
        startX={dayStartX}
        pitchOffsetY={pitchOffsetY}
        duration={rotationDuration}
        href={EARTH_TEXTURE_URLS.day}
      />
      <ScrollingEquirectPattern
        id={ids.oceanPattern}
        startX={dayStartX}
        pitchOffsetY={pitchOffsetY}
        duration={rotationDuration}
        href={EARTH_TEXTURE_URLS.oceanMask}
      />
      <ScrollingEquirectPattern
        id={ids.lightsPattern}
        startX={dayStartX}
        pitchOffsetY={pitchOffsetY}
        duration={rotationDuration}
        href={EARTH_TEXTURE_URLS.lights}
      />
      <ScrollingEquirectPattern
        id={ids.cloudsPattern}
        startX={cloudStartX}
        pitchOffsetY={pitchOffsetY}
        duration={cloudDuration}
        href={EARTH_TEXTURE_URLS.clouds}
      />

      <WarpedSphereMask
        id={ids.oceanMask}
        patternId={ids.oceanPattern}
        sphereWarpId={ids.sphereWarp}
        axialTilt={axialTilt}
      />
      <WarpedSphereMask
        id={ids.cloudsMask}
        patternId={ids.cloudsPattern}
        sphereWarpId={ids.sphereWarp}
        axialTilt={axialTilt}
      />
      <WarpedSphereMask
        id={ids.cloudShadowMask}
        patternId={ids.cloudsPattern}
        sphereWarpId={ids.sphereWarp}
        axialTilt={axialTilt}
        offsetX={geo.shadowDx}
        offsetY={geo.shadowDy}
      />

      <mask
        id={ids.cityNightMask}
        maskUnits="userSpaceOnUse"
        x="-10"
        y="-10"
        width="120"
        height="120"
      >
        <rect x="-10" y="-10" width="120" height="120" fill="black" />
        <path
          d={geo.cityNightPathD}
          fill="white"
          transform={`rotate(${geo.sunAngleDeg.toFixed(2)}, 50, 50)`}
          filter={`url(#${ids.terminatorBlur})`}
        />
      </mask>

      <linearGradient
        id={ids.sunAtmoGrad}
        gradientUnits="userSpaceOnUse"
        x1={geo.atmoX1}
        y1={geo.atmoY1}
        x2={geo.atmoX2}
        y2={geo.atmoY2}
      >
        <stop offset="0%" stopColor="white" stopOpacity="1" />
        <stop offset="48%" stopColor="white" stopOpacity="0.88" />
        <stop offset="70%" stopColor="white" stopOpacity="0.22" />
        <stop offset="86%" stopColor="white" stopOpacity="0.02" />
        <stop offset="100%" stopColor="white" stopOpacity="0" />
      </linearGradient>

      <mask
        id={ids.sunAtmoMask}
        maskUnits="userSpaceOnUse"
        x="-10"
        y="-10"
        width="120"
        height="120"
      >
        <rect
          x="-10"
          y="-10"
          width="120"
          height="120"
          fill={`url(#${ids.sunAtmoGrad})`}
        />
      </mask>

      <radialGradient id={ids.outerHaloGrad} cx="50%" cy="50%" r="50%">
        <stop offset="85%" stopColor="rgb(68, 138, 252)" stopOpacity="0.58" />
        <stop offset="89%" stopColor="rgb(38, 102, 232)" stopOpacity="0.28" />
        <stop offset="94%" stopColor="rgb(18, 56, 184)" stopOpacity="0.08" />
        <stop offset="100%" stopColor="rgb(10, 34, 136)" stopOpacity="0" />
      </radialGradient>

      <radialGradient id={ids.innerAtmoGrad} cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="rgb(36, 98, 232)" stopOpacity="0.01" />
        <stop offset="72%" stopColor="rgb(36, 98, 232)" stopOpacity="0.04" />
        <stop offset="88%" stopColor="rgb(54, 126, 248)" stopOpacity="0.20" />
        <stop offset="96%" stopColor="rgb(92, 162, 255)" stopOpacity="0.50" />
        <stop offset="100%" stopColor="rgb(132, 192, 255)" stopOpacity="0.68" />
      </radialGradient>

      <radialGradient id={ids.oceanSpecGrad} cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="rgb(255, 250, 238)" stopOpacity="0.34" />
        <stop offset="30%" stopColor="rgb(220, 236, 255)" stopOpacity="0.14" />
        <stop offset="68%" stopColor="rgb(150, 198, 255)" stopOpacity="0.04" />
        <stop offset="100%" stopColor="rgb(110, 168, 255)" stopOpacity="0" />
      </radialGradient>

      <radialGradient
        id={ids.limbShadeGrad}
        gradientUnits="userSpaceOnUse"
        cx={geo.subSolarCx}
        cy={geo.subSolarCy}
        r="76"
      >
        <stop offset="0%" stopColor="rgb(255, 253, 248)" stopOpacity="1" />
        <stop offset="56%" stopColor="rgb(236, 240, 248)" stopOpacity="1" />
        <stop offset="82%" stopColor="rgb(156, 168, 194)" stopOpacity="1" />
        <stop offset="100%" stopColor="rgb(68, 78, 108)" stopOpacity="1" />
      </radialGradient>
    </defs>
  );
}

interface EarthSvgLayersProps {
  ids: EarthSvgIds;
  geo: SvgLightingGeometry;
  axialTilt: number;
}

function EarthSvgLayers({ ids, geo, axialTilt }: EarthSvgLayersProps) {
  const sunRotate = `rotate(${geo.sunAngleDeg.toFixed(2)}, 50, 50)`;
  const tiltRotate = `rotate(${axialTilt}, 50, 50)`;

  return (
    <g clipPath={`url(#${ids.planetClip})`} style={{ isolation: "isolate" }}>
      <circle cx="50" cy="50" r="50" fill="#050e28" />

      <g transform={tiltRotate}>
        <rect
          x="0"
          y="0"
          width="100"
          height="100"
          fill={`url(#${ids.dayPattern})`}
          filter={`url(#${ids.dayWarp})`}
        />
      </g>

      <circle
        cx={geo.specCx}
        cy={geo.specCy}
        r="28"
        fill={`url(#${ids.oceanSpecGrad})`}
        mask={`url(#${ids.oceanMask})`}
        opacity={geo.specOpacity}
        style={{ mixBlendMode: "screen" }}
      />

      <rect
        x="0"
        y="0"
        width="100"
        height="100"
        fill="#020612"
        opacity="0.34"
        mask={`url(#${ids.cloudShadowMask})`}
        style={{ mixBlendMode: "multiply" }}
      />

      <rect
        x="0"
        y="0"
        width="100"
        height="100"
        fill="#fbfdff"
        opacity="0.88"
        mask={`url(#${ids.cloudsMask})`}
      />

      <circle
        cx="50"
        cy="50"
        r="50"
        fill={`url(#${ids.limbShadeGrad})`}
        style={{ mixBlendMode: "multiply" }}
      />

      <path
        d={geo.twilightArcD}
        fill="none"
        stroke="rgba(218, 92, 34, 0.48)"
        strokeWidth="3.8"
        transform={sunRotate}
        filter={`url(#${ids.twilightBlur})`}
        style={{ mixBlendMode: "screen" }}
      />

      <path
        d={geo.nightPathD}
        fill="rgb(2, 5, 14)"
        opacity="0.97"
        transform={sunRotate}
        filter={`url(#${ids.terminatorBlur})`}
        style={{ mixBlendMode: "multiply" }}
      />

      <g mask={`url(#${ids.cityNightMask})`} style={{ mixBlendMode: "screen" }}>
        <g transform={tiltRotate}>
          <rect
            x="0"
            y="0"
            width="100"
            height="100"
            fill={`url(#${ids.lightsPattern})`}
            filter={`url(#${ids.lightsWarp})`}
          />
        </g>
      </g>

      <circle
        cx="50"
        cy="50"
        r="50"
        fill={`url(#${ids.innerAtmoGrad})`}
        mask={`url(#${ids.sunAtmoMask})`}
        style={{ mixBlendMode: "screen" }}
      />
    </g>
  );
}

/**
 * Pure SVG + `feDisplacementMap` Earth renderer using a pure-vector orthographic
 * displacement map (`earth_sphere_displace.svg`), single-pass sRGB filter chains,
 * analytical 3D great-circle terminator geometry, water-masked ocean sun glint,
 * cloud parallax & drop shadows, post-sunset Black Marble city lights, and
 * directional Rayleigh cobalt atmosphere.
 */
function EarthSvg({
  size = 90,
  rotationDuration = 90,
  cloudDuration = 74,
  axialTilt = 23.44,
  viewerPitch = 10,
  initialLongitude = 22,
  sunDirection = DEFAULT_SUN_DIRECTION,
  paused = false,
  className,
}: EarthSvgProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const prefersReducedMotion = usePrefersReducedMotion();
  const effectivePaused = paused || prefersReducedMotion;

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    if (effectivePaused) {
      if (typeof svg.pauseAnimations === "function") {
        svg.pauseAnimations();
      }
    } else if (typeof svg.unpauseAnimations === "function") {
      svg.unpauseAnimations();
    }
  }, [effectivePaused]);

  const uid = useId().replace(/:/g, "");
  const ids: EarthSvgIds = {
    planetClip: `${PREFIX}-${uid}-clip`,
    sphereWarp: `${PREFIX}-${uid}-sphere-warp`,
    dayWarp: `${PREFIX}-${uid}-day-warp`,
    lightsWarp: `${PREFIX}-${uid}-lights-warp`,
    dayPattern: `${PREFIX}-${uid}-day-pat`,
    cloudsPattern: `${PREFIX}-${uid}-clouds-pat`,
    oceanPattern: `${PREFIX}-${uid}-ocean-pat`,
    lightsPattern: `${PREFIX}-${uid}-lights-pat`,
    oceanMask: `${PREFIX}-${uid}-ocean-mask`,
    cloudsMask: `${PREFIX}-${uid}-clouds-mask`,
    cloudShadowMask: `${PREFIX}-${uid}-cloud-shadow-mask`,
    terminatorBlur: `${PREFIX}-${uid}-term-blur`,
    twilightBlur: `${PREFIX}-${uid}-twilight-blur`,
    cityNightMask: `${PREFIX}-${uid}-city-night-mask`,
    sunAtmoGrad: `${PREFIX}-${uid}-sun-atmo-grad`,
    sunAtmoMask: `${PREFIX}-${uid}-sun-atmo-mask`,
    outerHaloGrad: `${PREFIX}-${uid}-outer-halo-grad`,
    innerAtmoGrad: `${PREFIX}-${uid}-inner-atmo-grad`,
    oceanSpecGrad: `${PREFIX}-${uid}-ocean-spec-grad`,
    limbShadeGrad: `${PREFIX}-${uid}-limb-shade-grad`,
  };

  // Match WebGL initial sub-camera longitude (200 SVG units = 360°) and gentle pitch shift
  const dayStartX = -50 - (initialLongitude / 360) * 200;
  const cloudStartX = -50 - ((initialLongitude - 14) / 360) * 200;
  const clampedPitch = Math.max(-22, Math.min(22, viewerPitch));
  const pitchOffsetY = (clampedPitch / 180) * 45;

  const geo = computeSvgLightingGeometry(sunDirection);

  return (
    <Root size={size} className={className}>
      <PlanetSvg
        ref={svgRef}
        viewBox="-8.5 -8.5 117 117"
        role="img"
        aria-label="Rotating planet Earth"
        preserveAspectRatio="xMidYMid meet"
      >
        <EarthSvgDefs
          ids={ids}
          geo={geo}
          axialTilt={axialTilt}
          dayStartX={dayStartX}
          cloudStartX={cloudStartX}
          pitchOffsetY={pitchOffsetY}
          rotationDuration={rotationDuration}
          cloudDuration={cloudDuration}
        />

        <circle
          cx="50"
          cy="50"
          r="58.5"
          fill={`url(#${ids.outerHaloGrad})`}
          mask={`url(#${ids.sunAtmoMask})`}
        />

        <EarthSvgLayers ids={ids} geo={geo} axialTilt={axialTilt} />
      </PlanetSvg>
    </Root>
  );
}

export default EarthSvg;
