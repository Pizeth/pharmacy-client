"use client";

import FloatingRazethGundam from "@/components/effect/customs/space/FloatingRazethGundam";
import WanderingSpaceShuttle from "@/components/effect/customs/space/WanderingSpaceShuttle";
import TV from "@/components/effect/customs/tv/tv";
import Earth from "@/components/effect/planets/earth";
import EarthMoonSystem from "@/components/effect/planets/EarthMoonSystem";
import SolarSystem from "@/components/effect/planets/SolarSystem";
import EclipseThemeToggle from "@/components/effect/themes/EclipseThemeToggle";
import { interpolateEclipseBackdropColor } from "@/components/effect/themes/eclipseVortex";
import Brightness2Icon from "@mui/icons-material/Brightness2";
import HomeIcon from "@mui/icons-material/Home";
import PublicIcon from "@mui/icons-material/Public";
import RestartAltIcon from "@mui/icons-material/RestartAlt";
import TrackChangesIcon from "@mui/icons-material/TrackChanges";
import { keyframes, styled, useMediaQuery, useTheme } from "@mui/material";
import Link from "next/link";
import { Suspense, useState } from "react";

const PREFIX = "RazethNotFound";

type NotFoundViewMode = "default" | "moon-orbit" | "solar-system";

const beaconPulse = keyframes`
  0%, 100% {
    opacity: 0.65;
    transform: scale(0.9);
  }
  50% {
    opacity: 1;
    transform: scale(1.2);
  }
`;

const omitTransientProp = (prop: PropertyKey): boolean =>
  typeof prop !== "string" || !prop.startsWith("$");

const PageRoot = styled("div", {
  name: PREFIX,
  slot: "Root",
  shouldForwardProp: omitTransientProp,
})<{ $fullScreen: boolean }>(({ $fullScreen }) => ({
  position: "relative",
  minHeight: $fullScreen ? "100dvh" : "100vh",
  height: $fullScreen ? "100dvh" : "auto",
  width: "100%",
  overflow: $fullScreen ? "hidden" : undefined,
  overflowX: "clip",
  transition: "color 320ms ease",
}));

const SpaceBackdrop = styled("div", {
  name: PREFIX,
  slot: "SpaceBackdrop",
})({
  position: "fixed",
  inset: 0,
  pointerEvents: "none",
  zIndex: 0,
});

const ContentColumn = styled("div", {
  name: PREFIX,
  slot: "ContentColumn",
  shouldForwardProp: omitTransientProp,
})<{ $fullScreen: boolean }>(({ $fullScreen }) => ({
  position: "relative",
  zIndex: 10,
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  width: "100%",
  height: $fullScreen ? "100%" : "auto",
}));

const TopHero = styled("div", {
  name: PREFIX,
  slot: "TopHero",
})(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  textAlign: "center",
  gap: theme.spacing(1.15),
  width: "100%",
  maxWidth: 960,
  padding: theme.spacing(1, 3, 0.75),
}));

const SrOnlyHeading = styled("h1", {
  name: PREFIX,
  slot: "SrOnlyHeading",
})({
  position: "absolute",
  width: 1,
  height: 1,
  padding: 0,
  margin: -1,
  overflow: "hidden",
  clip: "rect(0, 0, 0, 0)",
  whiteSpace: "nowrap",
  border: 0,
});

const SubtitleText = styled("p", {
  name: PREFIX,
  slot: "Subtitle",
  shouldForwardProp: omitTransientProp,
})<{ $isDark: boolean }>(({ $isDark }) => ({
  margin: 0,
  fontSize: "0.95rem",
  lineHeight: 1.45,
  color: $isDark ? "rgba(226, 232, 240, 0.82)" : "rgba(41, 37, 36, 0.8)",
  transition: "color 320ms ease",
}));

const HomeBeacon = styled("span", {
  name: PREFIX,
  slot: "HomeBeacon",
  shouldForwardProp: omitTransientProp,
})<{ $isDark: boolean }>(({ $isDark }) => ({
  width: 7,
  height: 7,
  borderRadius: "50%",
  backgroundColor: $isDark ? "#38bdf8" : "#0284c7",
  boxShadow: $isDark
    ? "0 0 8px #38bdf8, 0 0 14px rgba(56, 189, 248, 0.8)"
    : "0 0 6px rgba(2, 132, 199, 0.65)",
  flexShrink: 0,
  animation: `${beaconPulse} 2.4s ease-in-out infinite`,
  "@media (prefers-reduced-motion: reduce)": {
    animation: "none",
  },
}));

const HomeLink = styled(Link, {
  name: PREFIX,
  slot: "HomeLink",
  shouldForwardProp: omitTransientProp,
})<{ $isDark: boolean }>(({ theme, $isDark }) => ({
  position: "fixed",
  top: 16,
  left: 16,
  zIndex: 40,
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 8,
  height: 52,
  padding: "0 18px 0 14px",
  borderRadius: 9999,
  overflow: "hidden",
  border: `1.5px solid ${
    $isDark ? "rgba(56, 189, 248, 0.52)" : "rgba(2, 132, 199, 0.45)"
  }`,
  background: $isDark
    ? "linear-gradient(135deg, rgba(10, 19, 38, 0.92) 0%, rgba(17, 32, 62, 0.86) 55%, rgba(9, 17, 35, 0.94) 100%)"
    : "linear-gradient(135deg, rgba(255, 253, 248, 0.94) 0%, rgba(232, 244, 254, 0.9) 100%)",
  boxShadow: $isDark
    ? "inset 0 1px 0 rgba(186, 230, 253, 0.28), inset 0 -1px 0 rgba(56, 189, 248, 0.16), 0 0 18px rgba(14, 165, 233, 0.22), 0 8px 24px rgba(0, 0, 0, 0.72)"
    : "inset 0 1px 0 rgba(255, 255, 255, 0.9), 0 6px 18px rgba(14, 116, 144, 0.16), 0 0 0 1px rgba(56, 189, 248, 0.16)",
  color: $isDark ? "#e0f2fe" : "#0c4a6e",
  fontSize: "0.78rem",
  fontWeight: 700,
  letterSpacing: "0.14em",
  textDecoration: "none",
  backdropFilter: "blur(14px)",
  transition:
    "background 220ms ease, color 200ms ease, border-color 220ms ease, box-shadow 220ms ease, transform 200ms ease",
  "&::before": {
    content: '""',
    position: "absolute",
    inset: 0,
    background:
      "linear-gradient(108deg, transparent 22%, rgba(125, 211, 252, 0.28) 50%, transparent 78%)",
    transform: "translateX(-115%)",
    transition: "transform 520ms cubic-bezier(0.22, 1, 0.36, 1)",
    pointerEvents: "none",
  },
  "&:hover": {
    borderColor: "#38bdf8",
    background: $isDark
      ? "linear-gradient(135deg, rgba(14, 116, 144, 0.85) 0%, rgba(30, 58, 138, 0.92) 100%)"
      : "linear-gradient(135deg, #0284c7 0%, #1d4ed8 100%)",
    color: "#ffffff",
    boxShadow:
      "inset 0 1px 0 rgba(224, 242, 254, 0.5), 0 0 26px rgba(56, 189, 248, 0.52), 0 10px 26px rgba(0, 0, 0, 0.65)",
    transform: "translateY(-1px) scale(1.03)",
    "&::before": {
      transform: "translateX(115%)",
    },
  },
  "&:focus-visible": {
    outline: "2px solid #38bdf8",
    outlineOffset: 2,
  },
  [theme.breakpoints.down("sm")]: {
    top: 12,
    left: 12,
    height: 42,
    padding: "0 12px 0 10px",
    gap: 6,
    fontSize: "0.69rem",
    letterSpacing: "0.08em",
  },
}));

const ModeSwitchGroup = styled("div", {
  name: PREFIX,
  slot: "ModeSwitchGroup",
  shouldForwardProp: omitTransientProp,
})<{ $isDark: boolean; $floating: boolean }>(
  ({ theme, $isDark, $floating }) => ({
    position: $floating ? "fixed" : "relative",
    top: $floating ? 20 : undefined,
    left: $floating ? "50%" : undefined,
    transform: $floating ? "translateX(-50%)" : undefined,
    zIndex: $floating ? 40 : 12,
    display: "inline-flex",
    alignItems: "center",
    gap: 4,
    padding: 4,
    borderRadius: 9999,
    border: `1px solid ${
      $isDark ? "rgba(148, 163, 184, 0.3)" : "rgba(41, 37, 36, 0.2)"
    }`,
    backgroundColor: $isDark
      ? "rgba(15, 23, 42, 0.78)"
      : "rgba(255, 252, 245, 0.84)",
    boxShadow: $isDark
      ? "0 8px 24px rgba(0, 0, 0, 0.52)"
      : "0 6px 18px rgba(41, 37, 36, 0.12)",
    backdropFilter: "blur(12px)",
    transition: "background-color 200ms ease, border-color 200ms ease",
    ...($floating
      ? {
          [theme.breakpoints.down("sm")]: {
            top: 62,
          },
        }
      : {}),
  }),
);

const ModeOptionButton = styled("button", {
  name: PREFIX,
  slot: "ModeOption",
  shouldForwardProp: omitTransientProp,
})<{ $active: boolean; $isDark: boolean }>(({ theme, $active, $isDark }) => ({
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 6,
  height: 34,
  padding: "0 13px",
  borderRadius: 9999,
  border: `1px solid ${
    $active ? "rgba(56, 189, 248, 0.75)" : "transparent"
  }`,
  backgroundColor: $active
    ? $isDark
      ? "rgba(14, 116, 144, 0.45)"
      : "rgba(14, 165, 233, 0.18)"
    : "transparent",
  color: $active
    ? $isDark
      ? "#ffffff"
      : "#0c4a6e"
    : $isDark
      ? "rgba(226, 232, 240, 0.78)"
      : "rgba(41, 37, 36, 0.76)",
  fontSize: "0.78rem",
  fontWeight: $active ? 700 : 600,
  letterSpacing: "0.02em",
  whiteSpace: "nowrap",
  cursor: "pointer",
  transition:
    "background-color 180ms ease, border-color 180ms ease, color 180ms ease",
  "&:hover": {
    color: $isDark ? "#ffffff" : "#0c4a6e",
  },
  "&:focus-visible": {
    outline: "2px solid #38bdf8",
    outlineOffset: 1,
  },
  [theme.breakpoints.down("sm")]: {
    height: 30,
    padding: "0 10px",
    gap: 4,
    fontSize: "0.71rem",
  },
}));

const EarthShowcase = styled("div", {
  name: PREFIX,
  slot: "EarthShowcase",
})(({ theme }) => ({
  position: "relative",
  zIndex: 2,
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  gap: theme.spacing(1.25),
  width: "100%",
  padding: theme.spacing(0.5, 2, 3),
  background: "transparent",
}));

const ResetEarthButton = styled("button", {
  name: PREFIX,
  slot: "ResetEarthButton",
  shouldForwardProp: omitTransientProp,
})<{ $isDark: boolean }>(({ $isDark }) => ({
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 5,
  height: 30,
  padding: "0 12px",
  borderRadius: 9999,
  border: `1px solid ${
    $isDark ? "rgba(148, 163, 184, 0.3)" : "rgba(41, 37, 36, 0.22)"
  }`,
  backgroundColor: $isDark
    ? "rgba(15, 23, 42, 0.66)"
    : "rgba(255, 255, 255, 0.78)",
  color: $isDark ? "rgba(226, 232, 240, 0.88)" : "#292524",
  fontSize: "0.74rem",
  fontWeight: 600,
  letterSpacing: "0.03em",
  cursor: "pointer",
  backdropFilter: "blur(8px)",
  transition:
    "background-color 160ms ease, border-color 160ms ease, color 160ms ease",
  "&:hover": {
    borderColor: "rgba(56, 189, 248, 0.8)",
    color: $isDark ? "#ffffff" : "#0c4a6e",
  },
  "&:focus-visible": {
    outline: "2px solid #38bdf8",
    outlineOffset: 2,
  },
}));

const FullScreenStage = styled("div", {
  name: PREFIX,
  slot: "FullScreenStage",
})({
  position: "relative",
  zIndex: 2,
  width: "100vw",
  height: "100dvh",
  minHeight: "100vh",
});

interface ViewModeSwitchProps {
  mode: NotFoundViewMode;
  isDark: boolean;
  floating: boolean;
  onChangeMode: (nextMode: NotFoundViewMode) => void;
}

function ViewModeSwitch({
  mode,
  isDark,
  floating,
  onChangeMode,
}: ViewModeSwitchProps) {
  return (
    <ModeSwitchGroup
      role="radiogroup"
      aria-label="404 planetary view mode"
      $isDark={isDark}
      $floating={floating}
    >
      <ModeOptionButton
        type="button"
        role="radio"
        aria-checked={mode === "default"}
        $active={mode === "default"}
        $isDark={isDark}
        onClick={() => {
          onChangeMode("default");
        }}
      >
        <PublicIcon fontSize="inherit" aria-hidden="true" />
        Default
      </ModeOptionButton>

      <ModeOptionButton
        type="button"
        role="radio"
        aria-checked={mode === "moon-orbit"}
        $active={mode === "moon-orbit"}
        $isDark={isDark}
        onClick={() => {
          onChangeMode("moon-orbit");
        }}
      >
        <Brightness2Icon fontSize="inherit" aria-hidden="true" />
        Moon Orbit
      </ModeOptionButton>

      <ModeOptionButton
        type="button"
        role="radio"
        aria-checked={mode === "solar-system"}
        $active={mode === "solar-system"}
        $isDark={isDark}
        onClick={() => {
          onChangeMode("solar-system");
        }}
      >
        <TrackChangesIcon fontSize="inherit" aria-hidden="true" />
        Solar System
      </ModeOptionButton>
    </ModeSwitchGroup>
  );
}

interface DefaultEarthViewProps {
  isDarkText: boolean;
  viewMode: NotFoundViewMode;
  earthResetToken: number;
  onChangeMode: (nextMode: NotFoundViewMode) => void;
  onResetEarth: () => void;
}

function DefaultEarthView({
  isDarkText,
  viewMode,
  earthResetToken,
  onChangeMode,
  onResetEarth,
}: DefaultEarthViewProps) {
  return (
    <>
      <WanderingSpaceShuttle isDark={isDarkText} />
      <FloatingRazethGundam isDark={isDarkText} />

      <TopHero>
        <TV />

        <SubtitleText $isDark={isDarkText}>
          You&rsquo;re either misspelling the URL or requesting a page
          that&apos;s no longer here.
        </SubtitleText>

        <ViewModeSwitch
          mode={viewMode}
          isDark={isDarkText}
          floating={false}
          onChangeMode={onChangeMode}
        />
      </TopHero>

      <EarthShowcase>
        <Earth size={72} interactive resetToken={earthResetToken} />

        <ResetEarthButton
          type="button"
          $isDark={isDarkText}
          onClick={onResetEarth}
          aria-label="Reset Earth position and angle"
        >
          <RestartAltIcon fontSize="small" aria-hidden="true" />
          Reset
        </ResetEarthButton>
      </EarthShowcase>
    </>
  );
}

export function NotFoundUI() {
  const theme = useTheme();
  const isCompactViewport = useMediaQuery(theme.breakpoints.down("sm"));
  const [eclipseDark, setEclipseDark] = useState(true);
  const [eclipseProgress, setEclipseProgress] = useState(1);
  const [viewMode, setViewMode] = useState<NotFoundViewMode>("default");
  const [earthResetToken, setEarthResetToken] = useState(0);
  const isDarkText = eclipseProgress >= 0.45;
  const isFullScreen = viewMode !== "default";

  return (
    <PageRoot
      $fullScreen={isFullScreen}
      style={{
        backgroundColor: interpolateEclipseBackdropColor(eclipseProgress),
      }}
    >
      <SrOnlyHeading>404 — Page not found</SrOnlyHeading>

      <SpaceBackdrop
        className="bg-space bg-cover bg-center"
        style={{ opacity: eclipseProgress * 0.72 }}
      />

      <HomeLink href="/admin" $isDark={isDarkText}>
        <HomeBeacon $isDark={isDarkText} aria-hidden="true" />
        <HomeIcon fontSize="small" aria-hidden="true" />
        BACK TO HOME
      </HomeLink>

      <EclipseThemeToggle
        checked={eclipseDark}
        onChange={setEclipseDark}
        onProgressChange={setEclipseProgress}
        height={isCompactViewport ? 42 : 52}
        floatingTopRight
        ariaLabel="Toggle 404 eclipse dark mode"
      />

      {isFullScreen && (
        <ViewModeSwitch
          mode={viewMode}
          isDark={isDarkText}
          floating
          onChangeMode={setViewMode}
        />
      )}

      <ContentColumn $fullScreen={isFullScreen}>
        {viewMode === "default" && (
          <DefaultEarthView
            isDarkText={isDarkText}
            viewMode={viewMode}
            earthResetToken={earthResetToken}
            onChangeMode={setViewMode}
            onResetEarth={() => {
              setEarthResetToken((prev) => prev + 1);
            }}
          />
        )}

        {viewMode === "moon-orbit" && (
          <FullScreenStage>
            <EarthMoonSystem isDark={isDarkText} fullScreen />
          </FullScreenStage>
        )}

        {viewMode === "solar-system" && (
          <FullScreenStage>
            <SolarSystem fullScreen />
          </FullScreenStage>
        )}
      </ContentColumn>
    </PageRoot>
  );
}

export default function NotFound() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-black" />}>
      <NotFoundUI />
    </Suspense>
  );
}
