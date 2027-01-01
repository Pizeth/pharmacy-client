"use client";

import { keyframes, styled } from "@mui/material/styles";
import { useId } from "react";

const PREFIX = "RazethSpaceShuttle";

const shuttleCruise = keyframes`
  0% {
    transform: translate3d(-12vw, 18vh, 0) rotate(12deg) scale(0.94);
  }
  22% {
    transform: translate3d(24vw, 8vh, 0) rotate(-4deg) scale(1);
  }
  46% {
    transform: translate3d(72vw, 22vh, 0) rotate(14deg) scale(0.92);
  }
  50% {
    transform: translate3d(84vw, 29vh, 0) rotate(168deg) scale(0.9);
  }
  74% {
    transform: translate3d(42vw, 44vh, 0) rotate(192deg) scale(0.98);
  }
  96% {
    transform: translate3d(-8vw, 30vh, 0) rotate(172deg) scale(0.94);
  }
  100% {
    transform: translate3d(-12vw, 18vh, 0) rotate(12deg) scale(0.94);
  }
`;

const plumePulse = keyframes`
  0%, 100% {
    opacity: 0.72;
    transform: scaleX(0.92);
  }
  50% {
    opacity: 1;
    transform: scaleX(1.16);
  }
`;

const omitTransientProp = (prop: PropertyKey): boolean =>
  typeof prop !== "string" || !prop.startsWith("$");

const ShuttleTrack = styled("div", {
  name: PREFIX,
  slot: "Track",
})({
  position: "fixed",
  inset: 0,
  pointerEvents: "none",
  overflow: "hidden",
  zIndex: 6,
});

const ShuttleCruiser = styled("div", {
  name: PREFIX,
  slot: "Cruiser",
  shouldForwardProp: omitTransientProp,
})<{ $isDark: boolean }>(({ theme, $isDark }) => ({
  position: "absolute",
  top: 0,
  left: 0,
  width: 148,
  height: 92,
  willChange: "transform",
  filter: $isDark
    ? "drop-shadow(0 10px 22px rgba(56, 189, 248, 0.24)) drop-shadow(0 4px 10px rgba(0, 0, 0, 0.65))"
    : "drop-shadow(0 10px 18px rgba(15, 23, 42, 0.22))",
  animation: `${shuttleCruise} 44s ease-in-out infinite`,
  "@media (prefers-reduced-motion: reduce)": {
    animation: "none",
    transform: "translate3d(10vw, 22vh, 0) rotate(-10deg)",
  },
  [theme.breakpoints.down("sm")]: {
    width: 108,
    height: 68,
  },
}));

const ShuttleSvg = styled("svg", {
  name: PREFIX,
  slot: "Svg",
})({
  display: "block",
  width: "100%",
  height: "100%",
  overflow: "visible",
});

const PlumeGroup = styled("g", {
  name: PREFIX,
  slot: "Plume",
})({
  transformOrigin: "48px 72px",
  animation: `${plumePulse} 1.6s ease-in-out infinite`,
  "@media (prefers-reduced-motion: reduce)": {
    animation: "none",
  },
});

interface ShuttleDefsProps {
  idPrefix: string;
}

function ShuttleDefs({ idPrefix }: ShuttleDefsProps) {
  return (
    <defs>
      <linearGradient id={`${idPrefix}-hull`} x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#ffffff" />
        <stop offset="52%" stopColor="#e2e8f0" />
        <stop offset="86%" stopColor="#cbd5e1" />
        <stop offset="100%" stopColor="#94a3b8" />
      </linearGradient>
      <linearGradient id={`${idPrefix}-wing`} x1="15%" y1="0%" x2="85%" y2="100%">
        <stop offset="0%" stopColor="#f8fafc" />
        <stop offset="65%" stopColor="#cbd5e1" />
        <stop offset="100%" stopColor="#94a3b8" />
      </linearGradient>
      <linearGradient id={`${idPrefix}-tile`} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#334155" />
        <stop offset="55%" stopColor="#1e293b" />
        <stop offset="100%" stopColor="#0f172a" />
      </linearGradient>
      <linearGradient id={`${idPrefix}-glass`} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#bae6fd" />
        <stop offset="45%" stopColor="#0284c7" />
        <stop offset="100%" stopColor="#082f49" />
      </linearGradient>
      <linearGradient id={`${idPrefix}-plume`} x1="100%" y1="50%" x2="0%" y2="50%">
        <stop offset="0%" stopColor="#e0f2fe" stopOpacity="0.95" />
        <stop offset="35%" stopColor="#38bdf8" stopOpacity="0.72" />
        <stop offset="72%" stopColor="#818cf8" stopOpacity="0.32" />
        <stop offset="100%" stopColor="#6366f1" stopOpacity="0" />
      </linearGradient>
    </defs>
  );
}

interface ShuttleAirframeProps {
  idPrefix: string;
}

function ShuttleAirframe({ idPrefix }: ShuttleAirframeProps) {
  return (
    <g>
      {/* Far starboard delta wing */}
      <path
        d="M 108 58 L 154 32 L 172 34 L 156 56 Z"
        fill={`url(#${idPrefix}-wing)`}
        stroke="#475569"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path
        d="M 110 56 L 154 32 L 160 33 L 118 57 Z"
        fill={`url(#${idPrefix}-tile)`}
      />

      {/* Swept vertical stabilizer tail fin with rudder & orbital markings */}
      <path
        d="M 52 58 L 36 16 L 54 14 L 84 56 Z"
        fill={`url(#${idPrefix}-hull)`}
        stroke="#475569"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <path
        d="M 36 16 L 42 15.5 L 57 56 L 52 58 Z"
        fill={`url(#${idPrefix}-tile)`}
      />
      <line x1="48" y1="22" x2="62" y2="54" stroke="#94a3b8" strokeWidth="1" />
      <rect x="49" y="29" width="12" height="3.2" rx="1" fill="#0ea5e9" opacity="0.88" />
      <rect x="52" y="34" width="10" height="2" rx="0.8" fill="#e11d48" opacity="0.85" />

      {/* Main cylindrical white ceramic fuselage & curved nose */}
      <path
        d="M 52 56 L 164 56 C 194 56 218 62 224 72 C 218 82 192 88 160 88 L 52 88 Z"
        fill={`url(#${idPrefix}-hull)`}
        stroke="#334155"
        strokeWidth="1.35"
        strokeLinejoin="round"
      />

      {/* Black RCC thermal-tile belly & nose cap */}
      <path
        d="M 52 79 L 178 79 C 198 79 216 76 224 72 C 218 82 192 88 160 88 L 52 88 Z"
        fill={`url(#${idPrefix}-tile)`}
      />
      <path
        d="M 207 64 C 216 66 222 69 224 72 C 221 75 215 77 206 78 C 210 74 210 68 207 64 Z"
        fill="#0f172a"
      />

      {/* Payload bay doors, radiator panel seams & forward RCS ports */}
      <path
        d="M 86 60 L 166 60 L 166 75 L 86 75 Z"
        fill="none"
        stroke="#94a3b8"
        strokeWidth="1"
        strokeDasharray="16 3"
      />
      <line x1="112" y1="60" x2="112" y2="75" stroke="#94a3b8" strokeWidth="0.9" />
      <line x1="140" y1="60" x2="140" y2="75" stroke="#94a3b8" strokeWidth="0.9" />
      <circle cx="198" cy="69" r="1.4" fill="#1e293b" />
      <circle cx="202" cy="72" r="1.2" fill="#1e293b" />

      {/* Six-pane flight deck cockpit windows */}
      <path
        d="M 176 61 L 194 63 L 199 68 L 181 67 Z"
        fill={`url(#${idPrefix}-glass)`}
        stroke="#0f172a"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      <line x1="184" y1="62" x2="187" y2="67" stroke="#0f172a" strokeWidth="1" />
      <line x1="190" y1="62.7" x2="193" y2="67.5" stroke="#0f172a" strokeWidth="1" />

      {/* Near port double-delta wing with black RCC leading edge & elevons */}
      <path
        d="M 62 80 L 154 78 L 116 116 L 54 114 Z"
        fill={`url(#${idPrefix}-wing)`}
        stroke="#334155"
        strokeWidth="1.35"
        strokeLinejoin="round"
      />
      <path
        d="M 154 78 L 146 78.2 L 109 115.6 L 116 116 Z"
        fill={`url(#${idPrefix}-tile)`}
      />
      <path
        d="M 54 114 L 116 116 L 112 111 L 56 109 Z"
        fill="#334155"
        opacity="0.72"
      />
      <line x1="72" y1="106" x2="108" y2="108" stroke="#64748b" strokeWidth="1" />
      <rect x="82" y="92" width="16" height="2.8" rx="1" fill="#0ea5e9" opacity="0.82" />
      <rect x="82" y="96.5" width="11" height="2" rx="0.8" fill="#e11d48" opacity="0.8" />

      {/* Twin OMS pods & three RS-25 SSME main engine bells */}
      <path
        d="M 46 58 L 62 56 L 62 67 L 46 66 Z"
        fill="#cbd5e1"
        stroke="#334155"
        strokeWidth="1.1"
      />
      <path
        d="M 40 61 L 50 60 L 50 69 L 40 68 Z"
        fill={`url(#${idPrefix}-tile)`}
        stroke="#0f172a"
        strokeWidth="1"
      />
      <path
        d="M 38 69 L 51 67 L 51 77 L 38 75 Z"
        fill={`url(#${idPrefix}-tile)`}
        stroke="#0f172a"
        strokeWidth="1"
      />
      <path
        d="M 40 76 L 51 75 L 51 85 L 40 83 Z"
        fill={`url(#${idPrefix}-tile)`}
        stroke="#0f172a"
        strokeWidth="1"
      />
    </g>
  );
}

function ShuttlePlume({ idPrefix }: ShuttleDefsProps) {
  return (
    <PlumeGroup>
      <ellipse
        cx="22"
        cy="72"
        rx="24"
        ry="9"
        fill={`url(#${idPrefix}-plume)`}
      />
      <ellipse
        cx="30"
        cy="72"
        rx="13"
        ry="4.5"
        fill="#e0f2fe"
        opacity="0.72"
      />
    </PlumeGroup>
  );
}

export interface WanderingSpaceShuttleProps {
  isDark?: boolean;
}

function WanderingSpaceShuttle({ isDark = true }: WanderingSpaceShuttleProps) {
  const idPrefix = useId().replace(/:/g, "");

  return (
    <ShuttleTrack aria-hidden="true">
      <ShuttleCruiser $isDark={isDark}>
        <ShuttleSvg
          viewBox="0 0 240 132"
          role="img"
          aria-label="Wandering orbital space shuttle"
        >
          <ShuttleDefs idPrefix={idPrefix} />
          <ShuttlePlume idPrefix={idPrefix} />
          <ShuttleAirframe idPrefix={idPrefix} />
        </ShuttleSvg>
      </ShuttleCruiser>
    </ShuttleTrack>
  );
}

export default WanderingSpaceShuttle;
