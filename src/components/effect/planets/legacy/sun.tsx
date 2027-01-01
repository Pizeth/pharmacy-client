"use client";

import { shadowPulse } from "@/theme/keyframes";
import { CircleMask, Filter, Pattern } from "@/utils/componentUtils";
import { styled } from "@mui/material/styles";
import { useId } from "react";

const PREFIX = "RazethLegacyPlanetSun";

const Root = styled("div", {
  name: PREFIX,
  slot: "Root",
  overridesResolver: (_props, styles) => styles.root,
})(() => ({
  display: "flex",
  flexDirection: "column",
  justifyContent: "center",
  alignItems: "center",
  minHeight: "15vmin",
  height: "100%",
  width: "100%",
}));

const SunWrapper = styled("div", {
  name: PREFIX,
  slot: "Effect",
  overridesResolver: (_props, styles) => styles.effect,
})(() => ({
  position: "relative",
  borderRadius: "50%",
  boxShadow: `
    0px 0px 2vmin 1vmin rgba(255, 74, 0, 0.76),
    -0.25vmin 0px 0.5vmin 0.05vmin rgba(255, 26, 0, 0.8) inset,
    0.75vmin 0.1vmin 2vmin 1vmin rgba(255, 38, 0, 0.79) inset,
    1.2vmin 0.1vmin 2.5vmin 1.25vmin rgba(255, 50, 0, 0.78) inset,
    7.5vmin 0px 4vmin 1.75vmin rgba(255, 62, 0, 0.77) inset
  `,
  overflow: "hidden",
  animation: `${shadowPulse} 5s ease-in-out infinite`,
}));

interface LegacySunIds {
  fisheye: string;
  glareBlur: string;
  sunFlare: string;
  cloudsMask: string;
  atmosphereMask: string;
  atmosphereGradient: string;
  atmosphereMaskGradient: string;
  groundPattern: string;
  cloudsPattern: string;
}

function LegacySunDefs({ ids }: { ids: LegacySunIds }) {
  return (
    <defs>
      <Filter id={ids.fisheye} />
      <filter id={ids.glareBlur} x="-100%" y="-100%" width="300%" height="300%">
        <feGaussianBlur stdDeviation="10" />
      </filter>
      <filter id={ids.sunFlare}>
        <feTurbulence baseFrequency="0.05" numOctaves="5" seed="5" />
        <feColorMatrix type="hueRotate" values="0">
          <animate
            attributeName="values"
            from="0"
            to="360"
            dur="3s"
            repeatCount="indefinite"
          />
        </feColorMatrix>
        <feColorMatrix values="4.2 2.6 5 3 0 -2.6 1.4 -1.6 -2.8 3.2 -4.2 4.3 4.8 -5 -2.9 1.6 0.4 -0.5 0 0.1" />
      </filter>
      <CircleMask id={ids.cloudsMask} pattern={`url(#${ids.cloudsPattern})`} />
      <CircleMask
        id={ids.atmosphereMask}
        x={-5}
        y={-5}
        width={110}
        height={110}
        r={55}
        pattern={`url(#${ids.atmosphereMaskGradient})`}
      />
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
        id={ids.atmosphereGradient}
        cx="30%"
        cy="30%"
        r="75%"
        fx="25%"
        fy="25%"
      >
        <stop offset="0%" stopColor="rgba(255, 255, 200, 0)" />
        <stop offset="50%" stopColor="rgba(255, 215, 0, 0.25)" />
        <stop offset="75%" stopColor="rgba(255, 140, 0, 0.5)" />
        <stop offset="100%" stopColor="rgba(255, 69, 0, 0.75)" />
      </radialGradient>
      <Pattern
        id={ids.groundPattern}
        duration={75}
        href="/static/textures/sun.png"
      />
      <Pattern
        id={ids.cloudsPattern}
        duration={150}
        from={0}
        to={-200}
        href="/static/textures/earth_cloud.png"
      />
    </defs>
  );
}

function LegacySunSvg({ ids }: { ids: LegacySunIds }) {
  return (
    <svg
      viewBox="0 0 100 100"
      width="700"
      height="700"
      role="img"
      aria-label="Legacy SVG Sun"
    >
      <g transform="rotate(23.5, 50, 50)">
        <circle cx="50" cy="50" r="50" fill={`url(#${ids.groundPattern})`} />
        <rect
          width="100"
          height="100"
          filter={`url(#${ids.sunFlare})`}
          opacity="0.25"
        />
        <rect
          x="0"
          y="0"
          width="100"
          height="100"
          fill="rgba(229, 3, 33, 0.5)"
          mask={`url(#${ids.cloudsMask})`}
        />
        <circle
          cx="50"
          cy="50"
          r="50"
          fill={`url(#${ids.atmosphereGradient})`}
          mask={`url(#${ids.atmosphereMask})`}
          pointerEvents="none"
        />
        <circle
          cx="35"
          cy="35"
          r="20"
          fill="rgba(208, 0, 0, 0.55)"
          filter={`url(#${ids.glareBlur})`}
        />
      </g>
      <LegacySunDefs ids={ids} />
    </svg>
  );
}

/** Preserved original SVG Sun from master. */
function LegacySun() {
  const uid = useId().replace(/:/g, "");
  const ids: LegacySunIds = {
    fisheye: `${PREFIX}-${uid}-fisheye`,
    glareBlur: `${PREFIX}-${uid}-glare`,
    sunFlare: `${PREFIX}-${uid}-flare`,
    cloudsMask: `${PREFIX}-${uid}-clouds-mask`,
    atmosphereMask: `${PREFIX}-${uid}-atmo-mask`,
    atmosphereGradient: `${PREFIX}-${uid}-atmo-grad`,
    atmosphereMaskGradient: `${PREFIX}-${uid}-atmo-mask-grad`,
    groundPattern: `${PREFIX}-${uid}-ground-pat`,
    cloudsPattern: `${PREFIX}-${uid}-clouds-pat`,
  };

  return (
    <Root>
      <SunWrapper>
        <LegacySunSvg ids={ids} />
      </SunWrapper>
    </Root>
  );
}

export default LegacySun;
