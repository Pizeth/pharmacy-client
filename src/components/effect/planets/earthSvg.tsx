"use client";

import { styled } from "@mui/material";
import { useId } from "react";
import { EARTH_TEXTURE_URLS } from "./earthRenderer";

const PREFIX = "RazethPlanetEarthSvg";
const DEFAULT_SUN_DIRECTION: readonly [number, number, number] = [
  -0.78, 0.22, 0.58,
];

export interface EarthSvgProps {
  /** Overall stage size in `vmin` units (planet sphere spans ~85.5% of the stage, matching the WebGL renderer). */
  size?: number;
  /** Full surface rotation period in seconds. */
  rotationDuration?: number;
  /** Cloud shell rotation period in seconds (slightly faster for atmospheric parallax). */
  cloudDuration?: number;
  /** Earth's axial obliquity in degrees (default 23.44°). */
  axialTilt?: number;
  /** Starting sub-camera longitude in degrees East (default 22°E). */
  initialLongitude?: number;
  /** View-space sun vector [x, y, z] (+X right, +Y up, +Z toward viewer). */
  sunDirection?: readonly [number, number, number];
  /** Pause SVG SMIL rotation animations. */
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
  minHeight: "5vmin",
  height: `${size}vmin`,
  position: "relative",
  overflow: "visible",
}));

const SvgStage = styled("div", {
  name: PREFIX,
  slot: "Content",
  overridesResolver: (_props, styles) => styles.content,
})(() => ({
  position: "relative",
  aspectRatio: "1 / 1",
  height: "100%",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  userSelect: "none",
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
}));

export function computeSvgLightingGeometry(
  sunDirection: readonly [number, number, number],
) {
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

  // Slightly deeper post-sunset path for city-lights emergence (shifted ~4.5 units toward night)
  const cityRx = Math.max(
    0.05,
    Math.min(50, terminatorRx + (lz >= 0 ? 4.5 : -4.5)),
  );
  const cityNightPathD = `M 50 0 A 50 50 0 0 0 50 100 A ${cityRx.toFixed(3)} 50 0 0 ${terminatorSweep} 50 0 Z`;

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

/**
 * High-fidelity pure SVG + `feDisplacementMap` Earth renderer that mimics the
 * WebGL NASA Blue Marble pipeline using a pre-baked exact orthographic
 * displacement map (`color-interpolation-filters="sRGB"`), single-pass filter
 * grading, analytical 3D great-circle terminator geometry, water-masked ocean
 * sun glint, cloud parallax & shadows, warm twilight scattering, post-sunset
 * Black Marble city lights, and directional Rayleigh cobalt atmosphere.
 */
function EarthSvg({
  size = 90,
  rotationDuration = 90,
  cloudDuration = 74,
  axialTilt = 23.44,
  initialLongitude = 22,
  sunDirection = DEFAULT_SUN_DIRECTION,
  paused = false,
  className,
}: EarthSvgProps) {
  const uid = useId().replace(/:/g, "");
  const ids = {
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

  // Match WebGL initial sub-camera longitude (200 SVG units = 360°)
  const dayStartX = -50 - (initialLongitude / 360) * 200;
  const cloudStartX = -50 - ((initialLongitude - 14) / 360) * 200;

  const geo = computeSvgLightingGeometry(sunDirection);
  const canAnimate = !paused && rotationDuration > 0;
  const canAnimateClouds = !paused && cloudDuration > 0;

  return (
    <Root size={size} className={className}>
      <SvgStage>
        <PlanetSvg
          viewBox="-8.5 -8.5 117 117"
          role="img"
          aria-label="Rotating planet Earth"
          preserveAspectRatio="xMidYMid meet"
        >
          <defs>
            <clipPath id={ids.planetClip}>
              <circle cx="50" cy="50" r="50" />
            </clipPath>

            {/* Exact orthographic sphere projection for masks (ocean specular, clouds, shadows) */}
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

            {/* Single-pass sphere warp + NASA Blue Marble deep-ocean gamma contrast (avoids double rasterization) */}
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

            {/* Single-pass sphere warp + vivid warm sodium-gold Black Marble city lights + subtle bloom */}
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
                values="
                  2.65 0 0 0 -0.04
                  1.72 0 0 0 -0.03
                  0.68 0 0 0 -0.02
                  0    0 0 1  0
                "
                result="warmGold"
              />
              <feGaussianBlur in="warmGold" stdDeviation="0.35" result="bloom" />
              <feMerge>
                <feMergeNode in="bloom" />
                <feMergeNode in="warmGold" />
              </feMerge>
            </filter>

            {/* Soft atmospheric penumbra blurs for 3D curved terminator and sunset arc */}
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

            {/* Scrolling equirectangular textures (West-to-East rotation) */}
            <pattern
              id={ids.dayPattern}
              patternUnits="userSpaceOnUse"
              patternContentUnits="userSpaceOnUse"
              x={dayStartX}
              y="0"
              width="200"
              height="100"
            >
              {canAnimate && (
                <animate
                  attributeName="x"
                  from={dayStartX}
                  to={dayStartX + 200}
                  dur={`${rotationDuration}s`}
                  repeatCount="indefinite"
                />
              )}
              <image
                x="0"
                y="0"
                width="200"
                height="100"
                href={EARTH_TEXTURE_URLS.day}
                preserveAspectRatio="none"
              />
            </pattern>

            <pattern
              id={ids.oceanPattern}
              patternUnits="userSpaceOnUse"
              patternContentUnits="userSpaceOnUse"
              x={dayStartX}
              y="0"
              width="200"
              height="100"
            >
              {canAnimate && (
                <animate
                  attributeName="x"
                  from={dayStartX}
                  to={dayStartX + 200}
                  dur={`${rotationDuration}s`}
                  repeatCount="indefinite"
                />
              )}
              <image
                x="0"
                y="0"
                width="200"
                height="100"
                href={EARTH_TEXTURE_URLS.oceanMask}
                preserveAspectRatio="none"
              />
            </pattern>

            <pattern
              id={ids.lightsPattern}
              patternUnits="userSpaceOnUse"
              patternContentUnits="userSpaceOnUse"
              x={dayStartX}
              y="0"
              width="200"
              height="100"
            >
              {canAnimate && (
                <animate
                  attributeName="x"
                  from={dayStartX}
                  to={dayStartX + 200}
                  dur={`${rotationDuration}s`}
                  repeatCount="indefinite"
                />
              )}
              <image
                x="0"
                y="0"
                width="200"
                height="100"
                href={EARTH_TEXTURE_URLS.lights}
                preserveAspectRatio="none"
              />
            </pattern>

            <pattern
              id={ids.cloudsPattern}
              patternUnits="userSpaceOnUse"
              patternContentUnits="userSpaceOnUse"
              x={cloudStartX}
              y="0"
              width="200"
              height="100"
            >
              {canAnimateClouds && (
                <animate
                  attributeName="x"
                  from={cloudStartX}
                  to={cloudStartX + 200}
                  dur={`${cloudDuration}s`}
                  repeatCount="indefinite"
                />
              )}
              <image
                x="0"
                y="0"
                width="200"
                height="100"
                href={EARTH_TEXTURE_URLS.clouds}
                preserveAspectRatio="none"
              />
            </pattern>

            {/* Spherical-warped masks for water-only specular glint and airy cloud opacity */}
            <mask
              id={ids.oceanMask}
              maskUnits="userSpaceOnUse"
              x="0"
              y="0"
              width="100"
              height="100"
            >
              <g transform={`rotate(${axialTilt}, 50, 50)`}>
                <g filter={`url(#${ids.sphereWarp})`}>
                  <rect
                    x="0"
                    y="0"
                    width="100"
                    height="100"
                    fill={`url(#${ids.oceanPattern})`}
                  />
                </g>
              </g>
            </mask>

            <mask
              id={ids.cloudsMask}
              maskUnits="userSpaceOnUse"
              x="0"
              y="0"
              width="100"
              height="100"
            >
              <g transform={`rotate(${axialTilt}, 50, 50)`}>
                <g filter={`url(#${ids.sphereWarp})`}>
                  <rect
                    x="0"
                    y="0"
                    width="100"
                    height="100"
                    fill={`url(#${ids.cloudsPattern})`}
                  />
                </g>
              </g>
            </mask>

            <mask
              id={ids.cloudShadowMask}
              maskUnits="userSpaceOnUse"
              x="0"
              y="0"
              width="100"
              height="100"
            >
              <g
                transform={`translate(${geo.shadowDx.toFixed(2)}, ${geo.shadowDy.toFixed(2)})`}
              >
                <g transform={`rotate(${axialTilt}, 50, 50)`}>
                  <g filter={`url(#${ids.sphereWarp})`}>
                    <rect
                      x="0"
                      y="0"
                      width="100"
                      height="100"
                      fill={`url(#${ids.cloudsPattern})`}
                    />
                  </g>
                </g>
              </g>
            </mask>

            {/* Post-sunset night mask so city lights emerge strictly after dusk */}
            <mask
              id={ids.cityNightMask}
              maskUnits="userSpaceOnUse"
              x="-10"
              y="-10"
              width="120"
              height="120"
            >
              <rect x="-10" y="-10" width="120" height="120" fill="black" />
              <g transform={`rotate(${geo.sunAngleDeg.toFixed(2)}, 50, 50)`}>
                <path
                  d={geo.cityNightPathD}
                  fill="white"
                  filter={`url(#${ids.terminatorBlur})`}
                />
              </g>
            </mask>

            {/* Sun-facing directional mask for Rayleigh inner and outer atmosphere */}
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

            {/* Outer translucent NASA Blue Marble Rayleigh corona */}
            <radialGradient id={ids.outerHaloGrad} cx="50%" cy="50%" r="50%">
              <stop offset="85%" stopColor="rgb(68, 138, 252)" stopOpacity="0.58" />
              <stop offset="89%" stopColor="rgb(38, 102, 232)" stopOpacity="0.28" />
              <stop offset="94%" stopColor="rgb(18, 56, 184)" stopOpacity="0.08" />
              <stop offset="100%" stopColor="rgb(10, 34, 136)" stopOpacity="0" />
            </radialGradient>

            {/* Inner translucent Fresnel aerial haze (pristine clear center, rich cobalt horizon) */}
            <radialGradient id={ids.innerAtmoGrad} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgb(36, 98, 232)" stopOpacity="0.01" />
              <stop offset="72%" stopColor="rgb(36, 98, 232)" stopOpacity="0.04" />
              <stop offset="88%" stopColor="rgb(54, 126, 248)" stopOpacity="0.20" />
              <stop offset="96%" stopColor="rgb(92, 162, 255)" stopOpacity="0.50" />
              <stop offset="100%" stopColor="rgb(132, 192, 255)" stopOpacity="0.68" />
            </radialGradient>

            {/* Refined ocean specular sun glint */}
            <radialGradient id={ids.oceanSpecGrad} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgb(255, 250, 238)" stopOpacity="0.34" />
              <stop offset="30%" stopColor="rgb(220, 236, 255)" stopOpacity="0.14" />
              <stop offset="68%" stopColor="rgb(150, 198, 255)" stopOpacity="0.04" />
              <stop offset="100%" stopColor="rgb(110, 168, 255)" stopOpacity="0" />
            </radialGradient>

            {/* Soft 3D spherical cosine falloff centered near the sub-solar point */}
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

          {/* 1. Outer Rayleigh Atmospheric Corona (behind planet, sunlit crescent only) */}
          <circle
            cx="50"
            cy="50"
            r="58.5"
            fill={`url(#${ids.outerHaloGrad})`}
            mask={`url(#${ids.sunAtmoMask})`}
          />

          {/* 2. Clipped 3D Spherical Planet Layers */}
          <g
            clipPath={`url(#${ids.planetClip})`}
            style={{ isolation: "isolate" }}
          >
            {/* 2a. Deep ocean base + 4K NASA Blue Marble daytime albedo through single-pass orthographic feDisplacementMap */}
            <circle cx="50" cy="50" r="50" fill="#050e28" />
            <g transform={`rotate(${axialTilt}, 50, 50)`}>
              <g filter={`url(#${ids.dayWarp})`}>
                <rect
                  x="0"
                  y="0"
                  width="100"
                  height="100"
                  fill={`url(#${ids.dayPattern})`}
                />
              </g>
            </g>

            {/* 2b. Water-masked ocean specular sun glint */}
            <circle
              cx={geo.specCx}
              cy={geo.specCy}
              r="28"
              fill={`url(#${ids.oceanSpecGrad})`}
              mask={`url(#${ids.oceanMask})`}
              opacity={geo.specOpacity}
              style={{ mixBlendMode: "screen" }}
            />

            {/* 2c. Projected cloud shadows onto ocean & continents */}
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

            {/* 2d. Swirling cloud layer (warped with independent atmospheric drift) */}
            <rect
              x="0"
              y="0"
              width="100"
              height="100"
              fill="#fbfdff"
              opacity="0.88"
              mask={`url(#${ids.cloudsMask})`}
            />

            {/* 2e. Soft 3D spherical limb/cosine shading */}
            <circle
              cx="50"
              cy="50"
              r="50"
              fill={`url(#${ids.limbShadeGrad})`}
              style={{ mixBlendMode: "multiply" }}
            />

            {/* 2f. Subtle warm copper-amber twilight sunset scattering along curved 3D terminator */}
            <g transform={`rotate(${geo.sunAngleDeg.toFixed(2)}, 50, 50)`}>
              <path
                d={geo.twilightArcD}
                fill="none"
                stroke="rgba(218, 92, 34, 0.48)"
                strokeWidth="3.8"
                filter={`url(#${ids.twilightBlur})`}
                style={{ mixBlendMode: "screen" }}
              />
            </g>

            {/* 2g. Analytical curved 3D Day/Night Terminator shadow (darkens both surface AND night-side clouds) */}
            <g transform={`rotate(${geo.sunAngleDeg.toFixed(2)}, 50, 50)`}>
              <path
                d={geo.nightPathD}
                fill="rgb(2, 5, 14)"
                opacity="0.97"
                filter={`url(#${ids.terminatorBlur})`}
                style={{ mixBlendMode: "multiply" }}
              />
            </g>

            {/* 2h. Warm golden NASA Black Marble city lights masked strictly past sunset (single-pass warp+grade) */}
            <g
              mask={`url(#${ids.cityNightMask})`}
              style={{ mixBlendMode: "screen" }}
            >
              <g transform={`rotate(${axialTilt}, 50, 50)`}>
                <g filter={`url(#${ids.lightsWarp})`}>
                  <rect
                    x="0"
                    y="0"
                    width="100"
                    height="100"
                    fill={`url(#${ids.lightsPattern})`}
                  />
                </g>
              </g>
            </g>

            {/* 2i. Inner translucent Rayleigh atmospheric Fresnel haze (sunlit limb only) */}
            <circle
              cx="50"
              cy="50"
              r="50"
              fill={`url(#${ids.innerAtmoGrad})`}
              mask={`url(#${ids.sunAtmoMask})`}
              style={{ mixBlendMode: "screen" }}
            />
          </g>
        </PlanetSvg>
      </SvgStage>
    </Root>
  );
}

export default EarthSvg;
