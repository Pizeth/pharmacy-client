"use client";

import { CircleMask, Pattern } from "@/utils/componentUtils";
import { styled } from "@mui/material";
import { useId } from "react";

const PREFIX = "RazethLegacyPlanetEarth";

const Root = styled("div", {
  name: PREFIX,
  slot: "Root",
  shouldForwardProp: (prop: string) => prop !== "size",
  overridesResolver: (_props, styles) => styles.root,
})<{ size?: number }>(({ size = 100 }) => ({
  display: "flex",
  flexDirection: "column",
  justifyContent: "center",
  alignItems: "center",
  minHeight: "5vmin",
  height: `${size}vmin`,
  position: "relative",
  overflow: "visible",
}));

const EarthWrapper = styled("div", {
  name: PREFIX,
  slot: "Content",
  shouldForwardProp: (prop: string) => prop !== "sizeFactor",
  overridesResolver: (_props, styles) => styles.content,
})<{ sizeFactor: number }>(({ sizeFactor }) => ({
  position: "relative",
  aspectRatio: "1 / 1",
  borderRadius: "50%",
  fontSize: `${sizeFactor}vmin`,
  height: "85%",
  background: "transparent",
  overflow: "hidden",
  willChange: "transform",
  transform: "translate3d(0,0,0)",
  backfaceVisibility: "hidden",
  "&::after": {
    content: '""',
    position: "absolute",
    inset: 0,
    width: "100%",
    height: "100%",
    borderRadius: "50%",
    pointerEvents: "none",
    zIndex: 10,
    boxShadow: `
      0 0 0.05em -0.01em rgba(70, 89, 181, 0.5),
      0 0 0.08em 0.02em rgba(135, 206, 255, 0.3),
      inset 0.02em 0 0.04em -0.01em rgba(61, 76, 169, 0.7),
      inset 0.04em 0 0.09em 0px rgba(60, 75, 170, 0.5),
      inset -0.04em 0 0.15em 0px rgba(0, 0, 0, 0.5),
      inset -0.1em 0 0.12em 0.04em rgba(0, 0, 0, 0.7)
    `,
  },
}));

const AtmosphereWrapper = styled("div", {
  name: PREFIX,
  slot: "AtmosphereWrapper",
})(() => ({
  position: "absolute",
  aspectRatio: "1 / 1",
  borderRadius: "50%",
  height: "95%",
  zIndex: 0,
  left: "50%",
  top: "50%",
  transform: "translate(-50%, -50%)",
  overflow: "hidden",
}));

const LEGACY_DISPLACEMENT_URI =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180' viewBox='0 0 100 100'%3E %3Cdefs%3E %3ClinearGradient id='redGradient20' x1='1' x2='0' y1='0' y2='0' color-interpolation='sRGB' gradientUnits='objectBoundingBox'%3E %3Cstop offset='0%25' stop-color='rgb(255,0,0)' /%3E %3Cstop offset='100%25' stop-color='rgba(255,0,0,0)' /%3E %3C/linearGradient%3E %3ClinearGradient id='blueGradient20' x1='0' x2='0' y1='1' y2='0' color-interpolation='sRGB' gradientUnits='objectBoundingBox'%3E %3Cstop offset='0%25' stop-color='rgb(0,0,255)' /%3E %3Cstop offset='100%25' stop-color='rgba(0,0,255,0)' /%3E %3C/linearGradient%3E %3CradialGradient id='orthographicGradient' cx='0.5' cy='0.5' r='0.5'%3E %3Cstop offset='0%25' stop-color='white' stop-opacity='0.000' /%3E %3Cstop offset='50%25' stop-color='white' stop-opacity='0.134' /%3E %3Cstop offset='100%25' stop-color='white' stop-opacity='1.000' /%3E %3C/radialGradient%3E %3Cmask id='displacementMask'%3E %3Crect width='100' height='100' fill='black' /%3E %3Ccircle cx='50' cy='50' r='50' fill='url(%23orthographicGradient)' /%3E %3C/mask%3E %3C/defs%3E %3Crect fill='rgb(127,127,127)' width='100' height='100' /%3E %3Cg mask='url(%23displacementMask)'%3E %3Crect fill='rgb(0,255,0)' width='100' height='100' /%3E %3Crect style='mix-blend-mode: normal' fill='url(%23redGradient20)' width='100' height='100' /%3E %3Crect style='mix-blend-mode: exclusion' fill='url(%23blueGradient20)' width='100' height='100' /%3E %3C/g%3E%3C/svg%3E";

interface LegacyEarthIds {
  blur: string;
  turb: string;
  atmoBlur: string;
  glareBlur: string;
  sphericalWarp: string;
  oceanGrad: string;
  atmosphereGradient: string;
  atmosphereMaskGradient: string;
  nightMaskGradient: string;
  atmosphereMask: string;
  waterMask: string;
  groundMask: string;
  nightMask: string;
  cloudsMask: string;
  groundPattern: string;
  earthSurfacePattern: string;
  earthNightSurfacePattern: string;
  cloudsPattern: string;
}

function LegacyAtmosphereDefs({ ids }: { ids: LegacyEarthIds }) {
  return (
    <defs>
      <filter id={ids.blur} x="-100%" y="-100%" width="300%" height="300%">
        <feGaussianBlur in="SourceGraphic" stdDeviation="5" />
      </filter>
      <filter id={ids.turb} x="-100%" y="-100%" width="300%" height="300%">
        <feTurbulence
          type="turbulence"
          baseFrequency="0.05"
          numOctaves="2"
          result="turbulence"
          seed="70"
        />
        <feDisplacementMap in2="turbulence" in="SourceGraphic" scale="5" />
      </filter>
      <filter id={ids.atmoBlur} x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="1.5" />
      </filter>
    </defs>
  );
}

function LegacyAtmosphereGlow({ ids }: { ids: LegacyEarthIds }) {
  return (
    <AtmosphereWrapper>
      <svg viewBox="0 0 100 100" width="100%" height="100%" className="glow">
        <LegacyAtmosphereDefs ids={ids} />
        <g>
          <circle
            cx="50"
            cy="50"
            r="45"
            fill="none"
            stroke="rgba(80, 130, 255, 0.35)"
            strokeWidth="1.5"
            filter={`url(#${ids.atmoBlur})`}
          />
          <circle
            cx="50"
            cy="50"
            r="40"
            fill="rgb(20, 24, 87)"
            filter={`url(#${ids.blur}) url(#${ids.turb})`}
          />
        </g>
      </svg>
    </AtmosphereWrapper>
  );
}

function LegacyEarthSurfaceLayers({ ids }: { ids: LegacyEarthIds }) {
  return (
    <g transform="translate(50,50) scale(1.5) translate(-50,-50)">
      <rect
        x="0"
        y="0"
        width="100"
        height="100"
        fill={`url(#${ids.oceanGrad})`}
        mask={`url(#${ids.waterMask})`}
      />
      <rect
        x="0"
        y="0"
        width="100"
        height="100"
        fill={`url(#${ids.earthSurfacePattern})`}
        mask={`url(#${ids.groundMask})`}
      />
      <rect
        x="0"
        y="0"
        width="100"
        height="100"
        fill={`url(#${ids.earthNightSurfacePattern})`}
        mask={`url(#${ids.nightMask})`}
      />
      <rect
        x="0"
        y="0"
        width="150"
        height="150"
        fill="rgba(255, 255, 255, 1)"
        mask={`url(#${ids.cloudsMask})`}
      />
    </g>
  );
}

function LegacyEarthDefs({ ids }: { ids: LegacyEarthIds }) {
  return (
    <defs>
      <filter id={ids.sphericalWarp} height="120" width="120" x="-10" y="-10">
        <feImage
          href={LEGACY_DISPLACEMENT_URI}
          width="100"
          height="100"
          x="0"
          y="0"
          preserveAspectRatio="none"
          result="MAP"
        />
        <feDisplacementMap
          in="SourceGraphic"
          in2="MAP"
          scale="37"
          xChannelSelector="R"
          yChannelSelector="B"
        />
      </filter>
      <filter id={ids.glareBlur} x="-100%" y="-100%" width="300%" height="300%">
        <feGaussianBlur stdDeviation="10" />
      </filter>
      <radialGradient id={ids.oceanGrad} cx="50%" cy="50%" r="85%">
        <stop offset="0%" stopColor="rgb(1, 1, 35)" />
        <stop offset="50%" stopColor="rgb(5, 5, 55)" />
        <stop offset="85%" stopColor="rgb(14, 20, 84)" />
        <stop offset="100%" stopColor="rgb(24, 31, 99)" />
      </radialGradient>
      <linearGradient
        id={ids.atmosphereGradient}
        x1="0%"
        y1="0%"
        x2="100%"
        y2="100%"
      >
        <stop offset="0%" stopColor="rgba(255, 255, 255, 1)" />
        <stop offset="25%" stopColor="rgba(72, 89, 180, 0.15)" />
        <stop offset="100%" stopColor="rgba(20, 24, 87, 0.25)" />
      </linearGradient>
      <radialGradient
        id={ids.atmosphereMaskGradient}
        cx="50%"
        cy="50%"
        r="50%"
      >
        <stop offset="50%" stopColor="white" stopOpacity="0" />
        <stop offset="90%" stopColor="white" stopOpacity="1" />
        <stop offset="100%" stopColor="white" stopOpacity="0" />
      </radialGradient>
      <radialGradient
        id={ids.nightMaskGradient}
        gradientUnits="userSpaceOnUse"
        cx="10"
        cy="35"
        r="75"
        fx="15"
        fy="75"
      >
        <stop offset="35%" stopColor="black" stopOpacity="0" />
        <stop offset="75%" stopColor="white" stopOpacity="1" />
        <stop offset="100%" stopColor="white" stopOpacity="1" />
      </radialGradient>
      <CircleMask
        id={ids.atmosphereMask}
        x={0}
        y={0}
        width={100}
        height={100}
        r={50}
        pattern={`url(#${ids.atmosphereMaskGradient})`}
      />
      <CircleMask id={ids.waterMask} pattern="white" />
      <CircleMask
        id={ids.groundMask}
        pattern={`url(#${ids.groundPattern})`}
      />
      <CircleMask
        id={ids.nightMask}
        pattern={`url(#${ids.nightMaskGradient})`}
      />
      <CircleMask
        id={ids.cloudsMask}
        pattern={`url(#${ids.cloudsPattern})`}
        fill={`url(#${ids.atmosphereGradient})`}
      />
      <Pattern
        id={ids.groundPattern}
        duration={60}
        href="/static/textures/globe.svg"
      />
      <Pattern
        id={ids.earthSurfacePattern}
        duration={60}
        href="/static/textures/earth_day_4k.webp"
      />
      <Pattern
        id={ids.earthNightSurfacePattern}
        duration={60}
        href="/static/textures/earth_lights_2k.webp"
      />
      <Pattern
        id={ids.cloudsPattern}
        duration={70}
        href="/static/textures/earth_clouds_2k.webp"
      />
    </defs>
  );
}

function LegacyEarthSvg({ ids }: { ids: LegacyEarthIds }) {
  return (
    <svg
      viewBox="-0.5 -0.5 101 101"
      width="100%"
      height="100%"
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label="Legacy SVG Earth"
    >
      <g transform="rotate(23.5, 50, 50)">
        <g filter={`url(#${ids.sphericalWarp})`}>
          <LegacyEarthSurfaceLayers ids={ids} />
        </g>
        <rect
          x="-5"
          y="-5"
          width="110"
          height="110"
          fill={`url(#${ids.atmosphereGradient})`}
          mask={`url(#${ids.atmosphereMask})`}
        />
        <circle
          cx="5"
          cy="85"
          r="25"
          fill="rgba(255, 255, 255, 0.35)"
          filter={`url(#${ids.glareBlur})`}
        />
      </g>
      <LegacyEarthDefs ids={ids} />
    </svg>
  );
}

/** Preserved original SVG Earth from master. */
function LegacyEarth({ size = 90 }: { size?: number }) {
  const uid = useId().replace(/:/g, "");
  const ids: LegacyEarthIds = {
    blur: `${PREFIX}-${uid}-blur`,
    turb: `${PREFIX}-${uid}-turb`,
    atmoBlur: `${PREFIX}-${uid}-atmo-blur`,
    glareBlur: `${PREFIX}-${uid}-glare-blur`,
    sphericalWarp: `${PREFIX}-${uid}-spherical-warp`,
    oceanGrad: `${PREFIX}-${uid}-ocean-grad`,
    atmosphereGradient: `${PREFIX}-${uid}-atmo-grad`,
    atmosphereMaskGradient: `${PREFIX}-${uid}-atmo-mask-grad`,
    nightMaskGradient: `${PREFIX}-${uid}-night-mask-grad`,
    atmosphereMask: `${PREFIX}-${uid}-atmo-mask`,
    waterMask: `${PREFIX}-${uid}-water-mask`,
    groundMask: `${PREFIX}-${uid}-ground-mask`,
    nightMask: `${PREFIX}-${uid}-night-mask`,
    cloudsMask: `${PREFIX}-${uid}-clouds-mask`,
    groundPattern: `${PREFIX}-${uid}-ground-pat`,
    earthSurfacePattern: `${PREFIX}-${uid}-surface-pat`,
    earthNightSurfacePattern: `${PREFIX}-${uid}-night-pat`,
    cloudsPattern: `${PREFIX}-${uid}-clouds-pat`,
  };

  return (
    <Root size={size}>
      <LegacyAtmosphereGlow ids={ids} />
      <EarthWrapper sizeFactor={size}>
        <LegacyEarthSvg ids={ids} />
      </EarthWrapper>
    </Root>
  );
}

export default LegacyEarth;
