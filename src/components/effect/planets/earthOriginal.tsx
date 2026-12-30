"use client";

import { CircleMask, Pattern } from "@/utils/componentUtils";
import { styled } from "@mui/material";
import { useEffect, useRef } from "react";
import { usePrefersReducedMotion } from "./usePrefersReducedMotion";

const PREFIX = "RazethPlanetEarthOriginal";
const waterMask = `${PREFIX}-water-mask`;
const groundMask = `${PREFIX}-ground-mask`;
const nightMask = `${PREFIX}-night-mask`;
const cloudsMask = `${PREFIX}-clouds-mask`;
const topographyMask = `${PREFIX}-topography-mask`;
const bathymetryMask = `${PREFIX}-bathymetry-mask`;
const atmosphereMask = `${PREFIX}-atmosphere-mask`;
const atmosphereGradient = `${PREFIX}-atmosphere-gradient`;
const nightMaskGradient = `${PREFIX}-night-mask-gradient`;
const atmosphereMaskGradient = `${PREFIX}-atmosphere-mask-gradient`;
const lightFilter = `${PREFIX}-light-filter`;
const groundPattern = `${PREFIX}-ground-pattern`;
const topographyPattern = `${PREFIX}-topography-pattern`;
const bathymetryPattern = `${PREFIX}-bathymetry-pattern`;
const earthSurfacePattern = `${PREFIX}-earth-surface-pattern`;
const earthNightSurfacePattern = `${PREFIX}-earth-night-surface-pattern`;
const cloudsPattern = `${PREFIX}-clouds-pattern`;
const sphericalWarp = `${PREFIX}-spherical-warp`;

const LEGACY_WARP_URI =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180' viewBox='0 0 100 100'%3E %3Cdefs%3E %3ClinearGradient id='redGradient20' x1='1' x2='0' y1='0' y2='0' color-interpolation='sRGB' gradientUnits='objectBoundingBox'%3E %3Cstop offset='0%25' stop-color='rgb(255,0,0)' /%3E %3Cstop offset='100%25' stop-color='rgba(255,0,0,0)' /%3E %3C/linearGradient%3E %3ClinearGradient id='blueGradient20' x1='0' x2='0' y1='1' y2='0' color-interpolation='sRGB' gradientUnits='objectBoundingBox'%3E %3Cstop offset='0%25' stop-color='rgb(0,0,255)' /%3E %3Cstop offset='100%25' stop-color='rgba(0,0,255,0)' /%3E %3C/linearGradient%3E %3CradialGradient id='orthographicGradient' cx='0.5' cy='0.5' r='0.5'%3E %3Cstop offset='0%25' stop-color='white' stop-opacity='0.000' /%3E %3Cstop offset='10%25' stop-color='white' stop-opacity='0.005' /%3E %3Cstop offset='20%25' stop-color='white' stop-opacity='0.020' /%3E %3Cstop offset='30%25' stop-color='white' stop-opacity='0.046' /%3E %3Cstop offset='40%25' stop-color='white' stop-opacity='0.083' /%3E %3Cstop offset='50%25' stop-color='white' stop-opacity='0.134' /%3E %3Cstop offset='60%25' stop-color='white' stop-opacity='0.200' /%3E %3Cstop offset='70%25' stop-color='white' stop-opacity='0.286' /%3E %3Cstop offset='80%25' stop-color='white' stop-opacity='0.400' /%3E %3Cstop offset='90%25' stop-color='white' stop-opacity='0.564' /%3E %3Cstop offset='100%25' stop-color='white' stop-opacity='1.000' /%3E %3C/radialGradient%3E %3Cmask id='displacementMask'%3E %3Crect width='100' height='100' fill='black' /%3E %3Ccircle cx='50' cy='50' r='50' fill='url(%23orthographicGradient)' /%3E %3C/mask%3E %3C/defs%3E %3Crect fill='rgb(127,127,127)' width='100' height='100' /%3E %3Cg mask='url(%23displacementMask)'%3E %3Crect fill='rgb(0,255,0)' width='100' height='100' /%3E %3Crect style='mix-blend-mode: normal' fill='url(%23redGradient20)' width='100' height='100' /%3E %3Crect style='mix-blend-mode: exclusion' fill='url(%23blueGradient20)' width='100' height='100' /%3E %3C/g%3E%3C/svg%3E";

const LEGACY_LENS_URI =
  "data:image/svg+xml;charset=utf-8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='100' height='100' viewBox='0 0 100 100'%3E%3Cdefs%3E%3CradialGradient id='g' cx='15%25' cy='35%25' r='75%25'%3E%3Cstop offset='0%25' stop-color='%23fff'/%3E%3Cstop offset='100%25' stop-color='%23000'/%3E%3C/radialGradient%3E%3C/defs%3E%3Ccircle cx='50' cy='50' r='50' fill='url(%23g)'/%3E%3C/svg%3E";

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
  containerType: "inline-size",
}));

const EarthWrapper = styled("div", {
  name: PREFIX,
  slot: "Content",
  overridesResolver: (_props, styles) => styles.content,
})(() => ({
  position: "relative",
  aspectRatio: "1 / 1",
  borderRadius: "50%",
  fontSize: "100cqi",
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
      0 0 0.05em -0.01em rgb(70, 89, 181, 0.5),
      0 0 0.08em 0.02em rgba(135, 206, 255, 0.3),
      inset 0.02em 0 0.04em -0.01em rgb(61, 76, 169, 0.7),
      inset 0.04em 0 0.09em 0px rgb(60, 75, 170, 0.5),
      inset -0.04em 0 0.15em 0px rgba(0,0,0,0.5),
      inset -0.1em 0 0.12em 0.04em rgba(0,0,0,0.7)
    `,
  },
  "& .glow": {
    position: "absolute",
  },
  "#earth-original": {
    position: "absolute",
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

function LegacyHaloSvg({
  svgRef,
}: {
  svgRef: React.RefObject<SVGSVGElement | null>;
}) {
  return (
    <svg
      ref={svgRef}
      viewBox="0 0 100 100"
      width="100%"
      height="100%"
      className="glow"
    >
      <defs>
        <filter id="orig-blur" x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="5" />
        </filter>
        <filter id="orig-turb" x="-100%" y="-100%" width="300%" height="300%">
          <feTurbulence
            type="turbulence"
            baseFrequency="0.05"
            numOctaves="102.5"
            result="turbulence"
            seed="70"
          />
          <feDisplacementMap in2="turbulence" in="SourceGraphic" scale="5">
            <animate
              attributeName="scale"
              values="5;9;2;5"
              dur="5s"
              begin="0s"
              repeatCount="indefinite"
            />
          </feDisplacementMap>
        </filter>
        <filter id="orig-atmoBlur" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="1.5" />
        </filter>
      </defs>
      <circle
        cx="50"
        cy="50"
        r="45"
        fill="none"
        stroke="rgba(80, 130, 255, 0.35)"
        strokeWidth="1.5"
        filter="url(#orig-atmoBlur)"
      />
      <circle
        cx="50"
        cy="50"
        r="40"
        fill="rgb(20, 24, 87)"
        filter="url(#orig-blur) url(#orig-turb)"
      />
    </svg>
  );
}

function LegacySurfaceLayers() {
  return (
    <g transform="translate(50,50) scale(1.5) translate(-50,-50)">
      <rect
        x="0"
        y="0"
        width="100"
        height="100"
        fill="url(#orig-oceanGrad)"
        mask={`url(#${waterMask})`}
      />
      <rect
        x="0"
        y="0"
        width="100"
        height="100"
        fill="#1a4780"
        mask={`url(#${bathymetryMask})`}
      />
      <rect
        x="0"
        y="0"
        width="100"
        height="100"
        fill={`url(#${earthSurfacePattern})`}
        mask={`url(#${groundMask})`}
      />
      <rect
        x="0"
        y="0"
        width="100"
        height="100"
        fill="#FFFAFA"
        mask={`url(#${topographyMask})`}
      />
      <rect
        x="0"
        y="0"
        width="100"
        height="100"
        fill={`url(#${earthNightSurfacePattern})`}
        mask={`url(#${nightMask})`}
      />
      <rect
        x="0"
        y="0"
        width="150"
        height="150"
        fill="rgba(255, 255, 255, 1)"
        mask={`url(#${cloudsMask})`}
      />
    </g>
  );
}

function LegacyEarthDefs() {
  return (
    <defs>
      <filter id={sphericalWarp} height="120" width="120" x="-10" y="-10">
        <feImage
          href={LEGACY_WARP_URI}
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

      <filter
        id="orig-glare-blur-filter"
        x="-100%"
        y="-100%"
        width="300%"
        height="300%"
      >
        <feGaussianBlur stdDeviation="10" />
      </filter>

      <filter id={lightFilter} x="-50%" y="-50%" width="200%" height="200%">
        <feImage href={LEGACY_LENS_URI} result="lens" />
        <feGaussianBlur in="SourceGraphic" stdDeviation="0" result="lens" />
        <feDisplacementMap in="SourceGraphic" in2="lens" scale="3" />
        <feSpecularLighting
          in="SourceAlpha"
          result="specOut"
          specularConstant="1.5"
          specularExponent="25"
          lightingColor="#ffffee"
        >
          <fePointLight x="15" y="45" z="30" />
        </feSpecularLighting>
        <feComposite
          in="SourceGraphic"
          in2="specOut"
          operator="arithmetic"
          k1="0"
          k2="1"
          k3="1"
          k4="0"
        />
      </filter>

      <radialGradient id="orig-oceanGrad" cx="50%" cy="50%" r="85%">
        <stop offset="0%" stopColor="rgb(1, 1, 35)" />
        <stop offset="50%" stopColor="rgb(5, 5, 55)" />
        <stop offset="65%" stopColor="rgb(16, 17, 73)" />
        <stop offset="85%" stopColor="rgb(14, 20, 84)" />
        <stop offset="100%" stopColor="rgb(24, 31, 99)" />
      </radialGradient>

      <linearGradient
        id={atmosphereGradient}
        x1="0%"
        y1="0%"
        x2="100%"
        y2="100%"
      >
        <stop offset="0%" stopColor="rgb(255, 2555, 255, 1)" />
        <stop offset="25%" stopColor="rgb(72, 89, 180, 0.15)" />
        <stop offset="100%" stopColor="rgb(20, 24, 87, 0.25)" />
      </linearGradient>

      <radialGradient
        id={atmosphereMaskGradient}
        cx="50%"
        cy="50%"
        r="50%"
        fx="50%"
        fy="50%"
      >
        <stop offset="50%" stopColor="white" stopOpacity="0" />
        <stop offset="90%" stopColor="white" stopOpacity="1" />
        <stop offset="100%" stopColor="white" stopOpacity="0" />
      </radialGradient>

      <radialGradient
        id={nightMaskGradient}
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
        id={atmosphereMask}
        x={0}
        y={0}
        width={100}
        height={100}
        r={50}
        pattern={`url(#${atmosphereMaskGradient})`}
      />
      <CircleMask id={waterMask} pattern="white" />
      <CircleMask
        id={groundMask}
        pattern={`url(#${groundPattern})`}
        filterId={lightFilter}
      />
      <CircleMask id={nightMask} pattern={`url(#${nightMaskGradient})`} />
      <CircleMask id={topographyMask} pattern={`url(#${topographyPattern})`} />
      <CircleMask
        id={bathymetryMask}
        pattern={`url(#${bathymetryPattern})`}
        fill="white"
      />
      <CircleMask
        id={cloudsMask}
        pattern={`url(#${cloudsPattern})`}
        fill={`url(#${atmosphereGradient})`}
      />

      <Pattern id={groundPattern} duration={60} href="/static/textures/globe.svg" />
      <Pattern
        id={earthSurfacePattern}
        duration={60}
        href="https://upload.wikimedia.org/wikipedia/commons/4/4d/Whole_world_-_land_and_oceans.jpg"
      />
      <Pattern
        id={earthNightSurfacePattern}
        duration={60}
        href="/static/textures/black_marble.webp"
      />
      <Pattern
        id={topographyPattern}
        duration={60}
        href="https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/topography/gebco_08_rev_elev_21600x10800.jpg"
      />
      <Pattern
        id={bathymetryPattern}
        duration={60}
        href="https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-topography-bathymetry/july/world.topo.bathy.200407.3x21600x10800.jpg"
      />
      <Pattern
        id={cloudsPattern}
        duration={70}
        href="/static/textures/earth_cloud.png"
      />
    </defs>
  );
}

export interface EarthOriginalProps {
  size?: number;
  paused?: boolean;
}

/** Preserved original `master` SVG Earth implementation for side-by-side comparison. */
function EarthOriginal({ size = 90, paused = false }: EarthOriginalProps) {
  const haloSvgRef = useRef<SVGSVGElement | null>(null);
  const earthSvgRef = useRef<SVGSVGElement | null>(null);
  const prefersReducedMotion = usePrefersReducedMotion();
  const effectivePaused = paused || prefersReducedMotion;

  useEffect(() => {
    const svgs = [haloSvgRef.current, earthSvgRef.current];
    svgs.forEach((svg) => {
      if (!svg) return;
      if (effectivePaused) {
        if (typeof svg.pauseAnimations === "function") {
          svg.pauseAnimations();
        }
      } else if (typeof svg.unpauseAnimations === "function") {
        svg.unpauseAnimations();
      }
    });
  }, [effectivePaused]);

  return (
    <Root size={size}>
      <AtmosphereWrapper>
        <LegacyHaloSvg svgRef={haloSvgRef} />
      </AtmosphereWrapper>
      <EarthWrapper>
        <svg
          ref={earthSvgRef}
          id="earth-original"
          viewBox="-0.5 -0.5 101 101"
          width="100%"
          height="100%"
          preserveAspectRatio="xMidYMid slice"
          role="img"
          aria-label="Original SVG planet Earth"
        >
          <g transform="rotate(23.5, 50, 50)">
            <g filter={`url(#${sphericalWarp})`}>
              <LegacySurfaceLayers />
            </g>
            <rect
              x="-5"
              y="-5"
              width="110"
              height="110"
              fill={`url(#${atmosphereGradient})`}
              mask={`url(#${atmosphereMask})`}
            />
            <circle
              cx="5"
              cy="85"
              r="25"
              fill="rgba(255, 255, 255, 0.35)"
              filter="url(#orig-glare-blur-filter)"
              overflow="hidden"
            />
          </g>
          <LegacyEarthDefs />
        </svg>
      </EarthWrapper>
    </Root>
  );
}

export default EarthOriginal;
