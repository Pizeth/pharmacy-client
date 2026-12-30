"use client";

import { CircleMask, Filter, Pattern } from "@/utils/componentUtils";
import { styled } from "@mui/material";
import { useId } from "react";

const PREFIX = "RazethLegacyPlanetJupiter";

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
  height: "50vmin",
}));

const JupiterWrapper = styled("div", {
  name: PREFIX,
  slot: "Content",
  overridesResolver: (_props, styles) => styles.content,
})(() => ({
  position: "relative",
  aspectRatio: "1 / 1",
  borderRadius: "50%",
  height: "85%",
  background: "transparent",
  overflow: "hidden",
  "&::after": {
    content: '""',
    position: "absolute",
    top: 0,
    left: 0,
    width: "100%",
    height: "100%",
    borderRadius: "50%",
    pointerEvents: "none",
    zIndex: 10,
    boxShadow: `
      0px 0 20px rgba(255, 255, 255, 0.2),
      -5px 0px 8px rgba(255, 253, 231, 0.55) inset,
      15px 2px 25px #4B3621 inset,
      -24px -2px 34px #E2725B99 inset,
      250px 0px 44px #2F3E4666 inset,
      150px 0px 38px #5D4037aa inset
    `,
  },
}));

interface LegacyJupiterIds {
  fisheye: string;
  glareBlur: string;
  jupiterGlow: string;
  cloudsMask: string;
  atmosphereMask: string;
  atmosphereGradient: string;
  atmosphereMaskGradient: string;
  groundPattern: string;
  cloudsPattern: string;
}

function LegacyJupiterDefs({ ids }: { ids: LegacyJupiterIds }) {
  return (
    <defs>
      <Filter id={ids.fisheye} />
      <filter id={ids.glareBlur} x="-100%" y="-100%" width="300%" height="300%">
        <feGaussianBlur stdDeviation="10" />
      </filter>
      <filter id={ids.jupiterGlow} x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="10" result="blur" />
        <feComposite in="SourceGraphic" in2="blur" operator="over" />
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
        <stop offset="70%" stopColor="white" stopOpacity="0" />
        <stop offset="90%" stopColor="white" stopOpacity="1" />
        <stop offset="100%" stopColor="white" stopOpacity="0" />
      </radialGradient>
      <linearGradient
        id={ids.atmosphereGradient}
        x1="0%"
        y1="0%"
        x2="0%"
        y2="100%"
      >
        <stop offset="0%" stopColor="rgb(248, 199, 117)" />
        <stop offset="25%" stopColor="rgb(229, 226, 195)" />
        <stop offset="40%" stopColor="rgb(123, 48, 0)" />
        <stop offset="55%" stopColor="rgb(221, 199, 109)" />
        <stop offset="70%" stopColor="rgb(233, 249, 254)" />
        <stop offset="100%" stopColor="rgb(181, 160, 117)" />
      </linearGradient>
      <Pattern
        id={ids.groundPattern}
        duration={70}
        width={225.45}
        to={225.45}
        href="/static/textures/jupiter_4k.png"
      />
      <Pattern
        id={ids.cloudsPattern}
        duration={35}
        href="/static/textures/earth_cloud.png"
      />
    </defs>
  );
}

function LegacyJupiterSvg({ ids }: { ids: LegacyJupiterIds }) {
  return (
    <svg
      viewBox="-0.5 -0.5 101 101"
      width="100%"
      height="100%"
      role="img"
      aria-label="Legacy SVG Jupiter"
    >
      <g transform="rotate(3.2, 50, 50)">
        <circle
          cx="50"
          cy="50"
          r="50"
          fill={`url(#${ids.groundPattern})`}
          filter={`url(#${ids.jupiterGlow})`}
        />
        <rect
          x="0"
          y="0"
          width="100"
          height="100"
          fill="rgba(118, 118, 118, 0.35)"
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
          cx="75"
          cy="25"
          r="25"
          fill="rgba(255, 255, 255, .6)"
          filter={`url(#${ids.glareBlur})`}
        />
      </g>
      <LegacyJupiterDefs ids={ids} />
    </svg>
  );
}

/** Preserved original SVG Jupiter from master. */
function LegacyJupiter() {
  const uid = useId().replace(/:/g, "");
  const ids: LegacyJupiterIds = {
    fisheye: `${PREFIX}-${uid}-fisheye`,
    glareBlur: `${PREFIX}-${uid}-glare`,
    jupiterGlow: `${PREFIX}-${uid}-glow`,
    cloudsMask: `${PREFIX}-${uid}-clouds-mask`,
    atmosphereMask: `${PREFIX}-${uid}-atmo-mask`,
    atmosphereGradient: `${PREFIX}-${uid}-atmo-grad`,
    atmosphereMaskGradient: `${PREFIX}-${uid}-atmo-mask-grad`,
    groundPattern: `${PREFIX}-${uid}-ground-pat`,
    cloudsPattern: `${PREFIX}-${uid}-clouds-pat`,
  };

  return (
    <Root>
      <JupiterWrapper>
        <LegacyJupiterSvg ids={ids} />
      </JupiterWrapper>
    </Root>
  );
}

export default LegacyJupiter;
