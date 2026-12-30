"use client";

import { CircleMask, Filter, Pattern } from "@/utils/componentUtils";
import { styled } from "@mui/material";
import { useId } from "react";

const PREFIX = "RazethLegacyPlanetMoon";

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
  height: "100vh",
}));

interface LegacyMoonIds {
  fisheye: string;
  glareBlur: string;
  waterMask: string;
  groundMask: string;
  atmosphereMask: string;
  atmosphereGradient: string;
  atmosphereMaskGradient: string;
  groundPattern: string;
}

function LegacyMoonDefs({ ids }: { ids: LegacyMoonIds }) {
  return (
    <defs>
      <Filter id={ids.fisheye} />
      <filter id={ids.glareBlur} x="-100%" y="-100%" width="300%" height="300%">
        <feGaussianBlur stdDeviation="10" />
      </filter>
      <linearGradient
        id={ids.atmosphereGradient}
        x1="0%"
        y1="0%"
        x2="100%"
        y2="100%"
      >
        <stop offset="0%" stopColor="rgb(255,255,255)" stopOpacity="1" />
        <stop offset="100%" stopColor="rgb(255,255,255)" stopOpacity=".1" />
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
      <CircleMask
        id={ids.atmosphereMask}
        x={-5}
        y={-5}
        width={110}
        height={110}
        r={53}
        pattern={`url(#${ids.atmosphereMaskGradient})`}
      />
      <CircleMask id={ids.waterMask} pattern="white" />
      <CircleMask id={ids.groundMask} pattern={`url(#${ids.groundPattern})`} />
      <Pattern
        id={ids.groundPattern}
        duration={30}
        href="/static/textures/moon.png"
      />
    </defs>
  );
}

/** Preserved original SVG Moon from master. */
function LegacyMoon() {
  const uid = useId().replace(/:/g, "");
  const ids: LegacyMoonIds = {
    fisheye: `${PREFIX}-${uid}-fisheye`,
    glareBlur: `${PREFIX}-${uid}-glare`,
    waterMask: `${PREFIX}-${uid}-water-mask`,
    groundMask: `${PREFIX}-${uid}-ground-mask`,
    atmosphereMask: `${PREFIX}-${uid}-atmo-mask`,
    atmosphereGradient: `${PREFIX}-${uid}-atmo-grad`,
    atmosphereMaskGradient: `${PREFIX}-${uid}-atmo-mask-grad`,
    groundPattern: `${PREFIX}-${uid}-ground-pat`,
  };

  return (
    <Root>
      <svg
        viewBox="-5 -5 110 110"
        width="700"
        height="700"
        role="img"
        aria-label="Legacy SVG Moon"
      >
        <g transform="rotate(18.7, 50, 50)">
          <rect
            x="0"
            y="0"
            width="100"
            height="100"
            fill="rgba(0, 0, 0, 1)"
            mask={`url(#${ids.waterMask})`}
          />
          <rect
            x="0"
            y="0"
            width="100"
            height="100"
            fill="rgba(200, 200, 200, 1)"
            mask={`url(#${ids.groundMask})`}
          />
          <rect
            x="-5"
            y="-5"
            width="110"
            height="110"
            fill={`url(#${ids.atmosphereGradient})`}
            mask={`url(#${ids.atmosphereMask})`}
          />
          <circle
            cx="35"
            cy="35"
            r="20"
            fill="rgba(255, 255, 255, .4)"
            filter={`url(#${ids.glareBlur})`}
          />
        </g>
        <LegacyMoonDefs ids={ids} />
      </svg>
    </Root>
  );
}

export default LegacyMoon;
