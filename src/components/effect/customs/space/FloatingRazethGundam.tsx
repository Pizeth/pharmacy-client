"use client";

import { keyframes, styled } from "@mui/material/styles";
import { useId } from "react";

const PREFIX = "RazethFloatingGundam";

const zeroGravityFloat = keyframes`
  0% {
    transform: translate3d(0, 0px, 0) rotate(-7deg);
  }
  28% {
    transform: translate3d(-14px, -22px, 0) rotate(-2deg);
  }
  54% {
    transform: translate3d(-6px, -34px, 0) rotate(6deg);
  }
  80% {
    transform: translate3d(12px, -14px, 0) rotate(1deg);
  }
  100% {
    transform: translate3d(0, 0px, 0) rotate(-7deg);
  }
`;

const gnPulse = keyframes`
  0%, 100% {
    opacity: 0.78;
    transform: scale(0.95);
  }
  50% {
    opacity: 1;
    transform: scale(1.09);
  }
`;

const moteDrift = keyframes`
  0% {
    opacity: 0;
    transform: translate3d(0, 0, 0) scale(0.6);
  }
  25% {
    opacity: 0.9;
  }
  100% {
    opacity: 0;
    transform: translate3d(-24px, 28px, 0) scale(1.2);
  }
`;

const omitTransientProp = (prop: PropertyKey): boolean =>
  typeof prop !== "string" || !prop.startsWith("$");

const GundamAnchor = styled("div", {
  name: PREFIX,
  slot: "Anchor",
})(({ theme }) => ({
  position: "fixed",
  top: "26vh",
  right: "6vw",
  pointerEvents: "none",
  zIndex: 6,
  [theme.breakpoints.down("md")]: {
    top: "30vh",
    right: "2.5vw",
  },
  [theme.breakpoints.down("sm")]: {
    top: "36vh",
    right: 6,
  },
}));

const GundamBodyWrap = styled("div", {
  name: PREFIX,
  slot: "BodyWrap",
  shouldForwardProp: omitTransientProp,
})<{ $isDark: boolean }>(({ theme, $isDark }) => ({
  width: 158,
  height: 212,
  willChange: "transform",
  filter: $isDark
    ? "drop-shadow(0 14px 26px rgba(224, 26, 66, 0.32)) drop-shadow(0 6px 14px rgba(0, 0, 0, 0.72))"
    : "drop-shadow(0 12px 22px rgba(28, 25, 23, 0.24))",
  animation: `${zeroGravityFloat} 15s ease-in-out infinite`,
  "@media (prefers-reduced-motion: reduce)": {
    animation: "none",
    transform: "rotate(-5deg)",
  },
  [theme.breakpoints.down("md")]: {
    width: 126,
    height: 170,
  },
  [theme.breakpoints.down("sm")]: {
    width: 96,
    height: 130,
  },
}));

const GundamSvg = styled("svg", {
  name: PREFIX,
  slot: "Svg",
})({
  display: "block",
  width: "100%",
  height: "100%",
  overflow: "visible",
});

const GnCoreGlow = styled("g", {
  name: PREFIX,
  slot: "GnCoreGlow",
})({
  transformOrigin: "120px 104px",
  animation: `${gnPulse} 2.6s ease-in-out infinite`,
  "@media (prefers-reduced-motion: reduce)": {
    animation: "none",
  },
});

const GnMote = styled("circle", {
  name: PREFIX,
  slot: "GnMote",
  shouldForwardProp: omitTransientProp,
})<{ $delay: string }>(({ $delay }) => ({
  animation: `${moteDrift} 3.8s ease-out ${$delay} infinite`,
  "@media (prefers-reduced-motion: reduce)": {
    animation: "none",
    opacity: 0.45,
  },
}));

interface GundamDefsProps {
  idPrefix: string;
}

function GundamDefs({ idPrefix }: GundamDefsProps) {
  return (
    <defs>
      <linearGradient id={`${idPrefix}-obs`} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#353b4c" />
        <stop offset="48%" stopColor="#1b1f2a" />
        <stop offset="100%" stopColor="#0d1017" />
      </linearGradient>
      <linearGradient id={`${idPrefix}-plat`} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#f8fafc" />
        <stop offset="55%" stopColor="#cbd5e1" />
        <stop offset="100%" stopColor="#8592a6" />
      </linearGradient>
      <linearGradient id={`${idPrefix}-crim`} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#f43f5e" />
        <stop offset="48%" stopColor="#be123c" />
        <stop offset="100%" stopColor="#6b071e" />
      </linearGradient>
      <radialGradient id={`${idPrefix}-gn`} cx="50%" cy="50%" r="55%">
        <stop offset="0%" stopColor="#fff1f5" />
        <stop offset="42%" stopColor="#ff4d75" />
        <stop offset="78%" stopColor="#e11d48" stopOpacity="0.85" />
        <stop offset="100%" stopColor="#e11d48" stopOpacity="0" />
      </radialGradient>
      <linearGradient id={`${idPrefix}-ribbon`} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#ffd1dc" />
        <stop offset="50%" stopColor="#ff3b6b" />
        <stop offset="100%" stopColor="#be123c" />
      </linearGradient>
    </defs>
  );
}

interface GundamPartProps {
  idPrefix: string;
}

function GundamHead({ idPrefix }: GundamPartProps) {
  return (
    <g>
      {/* Swept obsidian ear fins + glowing GN ear rings */}
      <polygon
        points="100,48 89,37 94,54 101,57"
        fill={`url(#${idPrefix}-obs)`}
        stroke="#0b0d12"
        strokeWidth="1.2"
      />
      <polygon
        points="140,48 151,37 146,54 139,57"
        fill={`url(#${idPrefix}-obs)`}
        stroke="#0b0d12"
        strokeWidth="1.2"
      />
      <circle cx="101" cy="53" r="3.4" fill="#ff3b6b" />
      <circle cx="139" cy="53" r="3.4" fill="#ff3b6b" />

      {/* Main helmet dome & chin faceplate */}
      <polygon
        points="105,34 120,25 135,34 138,56 128,69 120,73 112,69 102,56"
        fill={`url(#${idPrefix}-plat)`}
        stroke="#0f131b"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <polygon
        points="108,49 120,54 132,49 129,63 120,68 111,63"
        fill={`url(#${idPrefix}-obs)`}
      />
      {/* Fierce glowing dual crimson sensor eyes */}
      <polygon points="109,52 117,55 115,57 109,55" fill="#ff4d75" />
      <polygon points="131,52 123,55 125,57 131,55" fill="#ff4d75" />
      <polygon points="118,65 120,72 122,65" fill={`url(#${idPrefix}-crim)`} />

      {/* Sweeping brushed-platinum V-Fin blades + anodized crimson center crest */}
      <polygon
        points="116,44 82,21 112,48"
        fill={`url(#${idPrefix}-plat)`}
        stroke="#0f131b"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <polygon
        points="124,44 158,21 128,48"
        fill={`url(#${idPrefix}-plat)`}
        stroke="#0f131b"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <polygon
        points="114,40 120,49 126,40 120,32"
        fill={`url(#${idPrefix}-crim)`}
        stroke="#0f131b"
        strokeWidth="1.1"
      />
      {/* Razeth diamond forehead medallion */}
      <circle cx="120" cy="39" r="2.6" fill="#fff1f5" opacity="0.92" />
    </g>
  );
}

function GundamTorsoArms({ idPrefix }: GundamPartProps) {
  return (
    <g>
      {/* Left-hip GN Gerbera Katana scabbard behind torso */}
      <polygon
        points="128,136 144,146 202,226 196,232 138,154"
        fill={`url(#${idPrefix}-obs)`}
        stroke="#0b0d12"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <line x1="145" y1="154" x2="195" y2="222" stroke="#cbd5e1" strokeWidth="1.3" />
      {/* Crimson-wrapped katana hilt & guard */}
      <polygon
        points="118,116 126,112 142,137 134,141"
        fill={`url(#${idPrefix}-crim)`}
        stroke="#0f131b"
        strokeWidth="1.1"
      />
      <ellipse cx="139" cy="141" rx="8" ry="3.4" transform="rotate(-34 139 141)" fill={`url(#${idPrefix}-plat)`} />

      {/* Translucent glowing GN Ribbon Conduits arching under shoulders */}
      <path
        d="M 76 86 C 65 98 69 112 84 114"
        fill="none"
        stroke={`url(#${idPrefix}-ribbon)`}
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        d="M 164 86 C 175 98 171 112 156 114"
        fill="none"
        stroke={`url(#${idPrefix}-ribbon)`}
        strokeWidth="5"
        strokeLinecap="round"
      />

      {/* Sharp angular Obsidian & Platinum Astray shoulder pauldrons */}
      <polygon
        points="92,76 58,68 62,92 86,102"
        fill={`url(#${idPrefix}-obs)`}
        stroke="#0b0d12"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <polygon points="88,77 65,71 70,80 86,84" fill={`url(#${idPrefix}-plat)`} />
      <polygon
        points="148,76 182,68 178,92 154,102"
        fill={`url(#${idPrefix}-obs)`}
        stroke="#0b0d12"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <polygon points="152,77 175,71 170,80 154,84" fill={`url(#${idPrefix}-plat)`} />

      {/* Torso: obsidian chest cowling + exposed crimson Astray waist skeleton */}
      <polygon
        points="92,78 148,78 144,122 132,144 108,144 96,122"
        fill={`url(#${idPrefix}-crim)`}
        stroke="#0b0d12"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <polygon
        points="90,78 112,84 108,112 94,106"
        fill={`url(#${idPrefix}-obs)`}
        stroke="#0b0d12"
        strokeWidth="1.3"
      />
      <polygon
        points="150,78 128,84 132,112 146,106"
        fill={`url(#${idPrefix}-obs)`}
        stroke="#0b0d12"
        strokeWidth="1.3"
      />
      <polygon
        points="110,118 130,118 127,138 113,138"
        fill={`url(#${idPrefix}-obs)`}
        stroke="#0b0d12"
        strokeWidth="1.2"
      />

      {/* Recessed circular GN Drive Solar Furnace chest core */}
      <GnCoreGlow>
        <circle cx="120" cy="102" r="19" fill={`url(#${idPrefix}-gn)`} />
        <circle cx="120" cy="102" r="10.5" fill="#ff3b6b" stroke="#ffd1dc" strokeWidth="1.8" />
        <circle cx="120" cy="102" r="5" fill="#fff5f7" />
      </GnCoreGlow>

      {/* Right arm + Folding GN Sword shield/blade mount */}
      <polygon
        points="76,98 92,102 88,134 72,130"
        fill={`url(#${idPrefix}-plat)`}
        stroke="#0f131b"
        strokeWidth="1.2"
      />
      <polygon
        points="70,130 88,134 80,168 62,162"
        fill={`url(#${idPrefix}-crim)`}
        stroke="#0f131b"
        strokeWidth="1.2"
      />
      {/* Folding GN Sword housing on right forearm */}
      <polygon
        points="68,120 50,156 58,184 74,174 82,136"
        fill={`url(#${idPrefix}-obs)`}
        stroke="#cbd5e1"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <polygon points="50,156 44,196 58,184" fill={`url(#${idPrefix}-plat)`} stroke="#0f131b" strokeWidth="1.1" />

      {/* Left arm with platinum gauntlet & crimson elbow frame */}
      <polygon
        points="164,98 148,102 152,134 168,130"
        fill={`url(#${idPrefix}-plat)`}
        stroke="#0f131b"
        strokeWidth="1.2"
      />
      <polygon
        points="152,132 169,129 175,164 159,167"
        fill={`url(#${idPrefix}-plat)`}
        stroke="#0f131b"
        strokeWidth="1.2"
      />
      <circle cx="164" cy="146" r="4" fill="#ff4d75" stroke="#ffd1dc" strokeWidth="1" />
      <polygon points="159,166 174,164 171,178 158,176" fill={`url(#${idPrefix}-crim)`} />
    </g>
  );
}

function GundamLegs({ idPrefix }: GundamPartProps) {
  return (
    <g>
      {/* Platinum V-shaped waist front skirt */}
      <polygon
        points="92,144 120,152 148,144 142,162 120,174 98,162"
        fill={`url(#${idPrefix}-plat)`}
        stroke="#0f131b"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <polygon points="113,152 127,152 124,172 116,172" fill={`url(#${idPrefix}-obs)`} />

      {/* Right leg (slightly bent in zero-gravity floating stance) */}
      <polygon
        points="96,164 114,168 106,214 86,208"
        fill={`url(#${idPrefix}-obs)`}
        stroke="#0b0d12"
        strokeWidth="1.3"
      />
      <polygon
        points="84,210 107,214 96,268 74,262"
        fill={`url(#${idPrefix}-plat)`}
        stroke="#0f131b"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <circle cx="91" cy="238" r="6.5" fill="#1b1f2a" stroke="#ff3b6b" strokeWidth="2.2" />
      {/* Right armored boot */}
      <polygon
        points="74,262 96,268 88,284 62,280"
        fill={`url(#${idPrefix}-obs)`}
        stroke="#cbd5e1"
        strokeWidth="1.1"
      />

      {/* Left leg (extended back slightly for weightless zero-G silhouette) */}
      <polygon
        points="126,168 144,164 156,210 136,214"
        fill={`url(#${idPrefix}-obs)`}
        stroke="#0b0d12"
        strokeWidth="1.3"
      />
      <polygon
        points="136,214 158,210 168,266 146,272"
        fill={`url(#${idPrefix}-plat)`}
        stroke="#0f131b"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <circle cx="154" cy="240" r="6.8" fill="#1b1f2a" stroke="#ff3b6b" strokeWidth="2.2" />
      {/* Left armored boot */}
      <polygon
        points="146,272 168,266 180,286 154,289"
        fill={`url(#${idPrefix}-obs)`}
        stroke="#cbd5e1"
        strokeWidth="1.1"
      />
    </g>
  );
}

export interface FloatingRazethGundamProps {
  isDark?: boolean;
}

function FloatingRazethGundam({ isDark = true }: FloatingRazethGundamProps) {
  const idPrefix = useId().replace(/:/g, "");

  return (
    <GundamAnchor aria-hidden="true">
      <GundamBodyWrap $isDark={isDark}>
        <GundamSvg
          viewBox="0 0 240 310"
          role="img"
          aria-label="Floating Razeth GN-001R Gundam"
        >
          <GundamDefs idPrefix={idPrefix} />
          {/* Trailing crimson GN Drive particle motes */}
          <GnMote cx="96" cy="116" r="2.6" fill="#ff4d75" $delay="0s" />
          <GnMote cx="144" cy="126" r="2.1" fill="#ffd1dc" $delay="1.1s" />
          <GnMote cx="118" cy="156" r="2.4" fill="#ff3b6b" $delay="2.2s" />
          <GnMote cx="132" cy="96" r="1.9" fill="#38bdf8" $delay="2.9s" />
          <GundamLegs idPrefix={idPrefix} />
          <GundamTorsoArms idPrefix={idPrefix} />
          <GundamHead idPrefix={idPrefix} />
        </GundamSvg>
      </GundamBodyWrap>
    </GundamAnchor>
  );
}

export default FloatingRazethGundam;
