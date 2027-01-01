"use client";

import { CircleMask, Filter, Pattern } from "@/utils/componentUtils";
import { styled } from "@mui/material";
import { Fragment, useId } from "react";

const PREFIX = "RazethLegacyPlanetMars";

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

const LEGACY_MARS_CLOUDS = [
  { id: 1, dur: 13, color: "rgba(160, 40, 0, .5)" },
  { id: 2, dur: 17, color: "rgba(200, 60, 0, .5)" },
  { id: 3, dur: 19, color: "rgba(255, 100, 0, .5)" },
];

interface LegacyMarsIds {
  fisheye: string;
  glareBlur: string;
  waterMask: string;
  groundMask: string;
  cloudsMask: string;
  atmosphereMask: string;
  atmosphereGradient: string;
  atmosphereMaskGradient: string;
  groundPattern: string;
  cloudsPattern: string;
}

function LegacyMarsDefs({ ids }: { ids: LegacyMarsIds }) {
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
        <stop offset="0%" stopColor="rgb(255,150,100)" stopOpacity="1" />
        <stop offset="100%" stopColor="rgb(200,100,50)" stopOpacity=".5" />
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
        r={55}
        pattern={`url(#${ids.atmosphereMaskGradient})`}
      />
      <CircleMask id={ids.waterMask} pattern="white" />
      <Pattern
        id={ids.groundPattern}
        duration={30}
        href="/static/textures/mars.png"
      />
      <CircleMask id={ids.groundMask} pattern={`url(#${ids.groundPattern})`} />
      {LEGACY_MARS_CLOUDS.map((cloud) => (
        <Fragment key={cloud.id}>
          <Pattern
            id={`${ids.cloudsPattern}-${cloud.id}`}
            duration={cloud.dur}
            href="/static/textures/earth_cloud.png"
          />
          <CircleMask
            id={`${ids.cloudsMask}-${cloud.id}`}
            pattern={`url(#${ids.cloudsPattern}-${cloud.id})`}
          />
        </Fragment>
      ))}
    </defs>
  );
}

/** Preserved original SVG Mars from master. */
function LegacyMars() {
  const uid = useId().replace(/:/g, "");
  const ids: LegacyMarsIds = {
    fisheye: `${PREFIX}-${uid}-fisheye`,
    glareBlur: `${PREFIX}-${uid}-glare`,
    waterMask: `${PREFIX}-${uid}-water-mask`,
    groundMask: `${PREFIX}-${uid}-ground-mask`,
    cloudsMask: `${PREFIX}-${uid}-clouds-mask`,
    atmosphereMask: `${PREFIX}-${uid}-atmo-mask`,
    atmosphereGradient: `${PREFIX}-${uid}-atmo-grad`,
    atmosphereMaskGradient: `${PREFIX}-${uid}-atmo-mask-grad`,
    groundPattern: `${PREFIX}-${uid}-ground-pat`,
    cloudsPattern: `${PREFIX}-${uid}-clouds-pat`,
  };

  return (
    <Root>
      <svg
        viewBox="-5 -5 110 110"
        width="700"
        height="700"
        role="img"
        aria-label="Legacy SVG Mars"
      >
        <g transform="rotate(25.2, 50, 50)">
          <rect
            x="0"
            y="0"
            width="100"
            height="100"
            fill="rgba(100, 50, 50, 1)"
            mask={`url(#${ids.waterMask})`}
          />
          <rect
            x="0"
            y="0"
            width="100"
            height="100"
            fill="rgba(255, 130, 100, 1)"
            mask={`url(#${ids.groundMask})`}
          />
          {LEGACY_MARS_CLOUDS.map((cloud) => (
            <rect
              key={cloud.id}
              x="0"
              y="0"
              width="100"
              height="100"
              fill={cloud.color}
              mask={`url(#${ids.cloudsMask}-${cloud.id})`}
            />
          ))}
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
        <LegacyMarsDefs ids={ids} />
      </svg>
    </Root>
  );
}

export default LegacyMars;
