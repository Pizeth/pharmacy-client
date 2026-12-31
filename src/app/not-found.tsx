"use client";

import TV from "@/components/effect/customs/tv/tv";
import Earth from "@/components/effect/planets/earth";
import SolarSystem from "@/components/effect/planets/SolarSystem";
import EclipseThemeToggle from "@/components/effect/themes/EclipseThemeToggle";
import { interpolateEclipseBackdropColor } from "@/components/effect/themes/eclipseVortex";
import PublicIcon from "@mui/icons-material/Public";
import TrackChangesIcon from "@mui/icons-material/TrackChanges";
import { styled, useMediaQuery, useTheme } from "@mui/material";
import Link from "next/link";
import { Suspense, useState } from "react";

const PREFIX = "RazethNotFound";

const omitTransientProp = (prop: PropertyKey): boolean =>
  typeof prop !== "string" || !prop.startsWith("$");

const PageRoot = styled("div", {
  name: PREFIX,
  slot: "Root",
})({
  position: "relative",
  minHeight: "100vh",
  width: "100%",
  overflowX: "clip",
  transition: "color 320ms ease",
});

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
})({
  position: "relative",
  zIndex: 10,
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  width: "100%",
});

const TopHero = styled("div", {
  name: PREFIX,
  slot: "TopHero",
})(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  textAlign: "center",
  gap: theme.spacing(1.25),
  width: "100%",
  maxWidth: 960,
  padding: theme.spacing(1, 3, 1.5),
}));

const MessageBlock = styled("div", {
  name: PREFIX,
  slot: "MessageBlock",
})({
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: 6,
});

const Heading = styled("h1", {
  name: PREFIX,
  slot: "Heading",
  shouldForwardProp: omitTransientProp,
})<{ $isDark: boolean }>(({ $isDark }) => ({
  margin: 0,
  fontSize: "clamp(1.75rem, 3.2vw, 2.5rem)",
  fontWeight: 800,
  letterSpacing: "-0.02em",
  color: $isDark ? "#f8fafc" : "#1c1917",
  transition: "color 320ms ease",
}));

const SubtitleText = styled("p", {
  name: PREFIX,
  slot: "Subtitle",
  shouldForwardProp: omitTransientProp,
})<{ $isDark: boolean }>(({ $isDark }) => ({
  margin: 0,
  fontSize: "0.98rem",
  lineHeight: 1.5,
  color: $isDark ? "rgba(226, 232, 240, 0.8)" : "rgba(41, 37, 36, 0.78)",
  transition: "color 320ms ease",
}));

const SolarToggleButton = styled("button", {
  name: PREFIX,
  slot: "SolarToggle",
  shouldForwardProp: omitTransientProp,
})<{ $isDark: boolean; $active: boolean }>(({ $isDark, $active }) => ({
  display: "inline-flex",
  alignItems: "center",
  gap: 10,
  padding: "7px 14px 7px 12px",
  borderRadius: 9999,
  border: `1px solid ${
    $active
      ? "rgba(56, 189, 248, 0.72)"
      : $isDark
        ? "rgba(148, 163, 184, 0.34)"
        : "rgba(41, 37, 36, 0.24)"
  }`,
  backgroundColor: $active
    ? $isDark
      ? "rgba(14, 116, 144, 0.34)"
      : "rgba(14, 165, 233, 0.14)"
    : $isDark
      ? "rgba(15, 23, 42, 0.7)"
      : "rgba(255, 255, 255, 0.78)",
  color: $isDark ? "#f1f5f9" : "#1c1917",
  fontSize: "0.82rem",
  fontWeight: 600,
  letterSpacing: "0.02em",
  cursor: "pointer",
  backdropFilter: "blur(10px)",
  transition:
    "background-color 200ms ease, border-color 200ms ease, color 200ms ease",
  "&:hover": {
    borderColor: "rgba(56, 189, 248, 0.85)",
  },
  "&:focus-visible": {
    outline: "2px solid #38bdf8",
    outlineOffset: 2,
  },
}));

const SolarSwitchTrack = styled("span", {
  name: PREFIX,
  slot: "SolarSwitchTrack",
  shouldForwardProp: omitTransientProp,
})<{ $active: boolean; $isDark: boolean }>(({ $active, $isDark }) => ({
  position: "relative",
  width: 38,
  height: 20,
  borderRadius: 9999,
  backgroundColor: $active
    ? "#0ea5e9"
    : $isDark
      ? "rgba(100, 116, 139, 0.55)"
      : "rgba(120, 113, 108, 0.35)",
  transition: "background-color 200ms ease",
  flexShrink: 0,
}));

const SolarSwitchThumb = styled("span", {
  name: PREFIX,
  slot: "SolarSwitchThumb",
  shouldForwardProp: omitTransientProp,
})<{ $active: boolean }>(({ $active }) => ({
  position: "absolute",
  top: 2,
  left: 2,
  width: 16,
  height: 16,
  borderRadius: "50%",
  backgroundColor: "#ffffff",
  boxShadow: "0 1px 4px rgba(0, 0, 0, 0.32)",
  transform: $active ? "translateX(18px)" : "translateX(0px)",
  transition: "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)",
}));

const HomeLink = styled(Link, {
  name: PREFIX,
  slot: "HomeLink",
  shouldForwardProp: omitTransientProp,
})<{ $isDark: boolean }>(({ $isDark }) => ({
  position: "relative",
  zIndex: 20,
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  minWidth: 200,
  padding: "10px 26px",
  borderRadius: 9999,
  border: "1px solid #e1232e",
  backgroundColor: $isDark ? "rgba(225, 35, 46, 0.14)" : "rgba(225, 35, 46, 0.08)",
  color: $isDark ? "#ffffff" : "#991b1b",
  fontSize: "0.92rem",
  fontWeight: 600,
  letterSpacing: "0.14em",
  textDecoration: "none",
  transition: "background-color 220ms ease, color 220ms ease, transform 220ms ease",
  "&:hover": {
    backgroundColor: "#e1232e",
    color: "#ffffff",
    transform: "scale(1.04)",
  },
}));

const EarthShowcase = styled("div", {
  name: PREFIX,
  slot: "EarthShowcase",
})(({ theme }) => ({
  position: "relative",
  zIndex: 2,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  width: "100%",
  padding: theme.spacing(0.5, 2, 4),
}));

const SolarSection = styled("div", {
  name: PREFIX,
  slot: "SolarSection",
})({
  position: "relative",
  zIndex: 2,
  width: "100%",
});

interface SolarSystemModeToggleProps {
  active: boolean;
  isDark: boolean;
  onToggle: () => void;
}

function SolarSystemModeToggle({
  active,
  isDark,
  onToggle,
}: SolarSystemModeToggleProps) {
  return (
    <SolarToggleButton
      type="button"
      role="switch"
      aria-checked={active}
      aria-label="Toggle 3D Solar System view"
      $isDark={isDark}
      $active={active}
      onClick={onToggle}
    >
      {active ? (
        <TrackChangesIcon fontSize="small" />
      ) : (
        <PublicIcon fontSize="small" />
      )}
      <span>{active ? "3D Solar System: ON" : "3D Solar System: OFF"}</span>
      <SolarSwitchTrack $active={active} $isDark={isDark}>
        <SolarSwitchThumb $active={active} />
      </SolarSwitchTrack>
    </SolarToggleButton>
  );
}

interface NotFoundHeroProps {
  isDarkText: boolean;
  showSolarSystem: boolean;
  onToggleSolarSystem: () => void;
}

function NotFoundHero({
  isDarkText,
  showSolarSystem,
  onToggleSolarSystem,
}: NotFoundHeroProps) {
  return (
    <TopHero>
      <TV />

      <MessageBlock>
        <Heading $isDark={isDarkText}>404 — Oh no!!</Heading>
        <SubtitleText $isDark={isDarkText}>
          You&rsquo;re either misspelling the URL or requesting a page
          that&apos;s no longer here.
        </SubtitleText>
      </MessageBlock>

      <HomeLink href="/admin" $isDark={isDarkText}>
        GO BACK HOME
      </HomeLink>

      <SolarSystemModeToggle
        active={showSolarSystem}
        isDark={isDarkText}
        onToggle={onToggleSolarSystem}
      />
    </TopHero>
  );
}

export function NotFoundUI() {
  const theme = useTheme();
  const isCompactViewport = useMediaQuery(theme.breakpoints.down("sm"));
  const [eclipseDark, setEclipseDark] = useState(true);
  const [eclipseProgress, setEclipseProgress] = useState(1);
  const [showSolarSystem, setShowSolarSystem] = useState(false);
  const isDarkText = eclipseProgress >= 0.45;

  return (
    <PageRoot
      style={{
        backgroundColor: interpolateEclipseBackdropColor(eclipseProgress),
      }}
    >
      <SpaceBackdrop
        className="bg-space bg-cover bg-center"
        style={{ opacity: eclipseProgress * 0.72 }}
      />

      <EclipseThemeToggle
        checked={eclipseDark}
        onChange={setEclipseDark}
        onProgressChange={setEclipseProgress}
        height={isCompactViewport ? 42 : 52}
        floatingTopRight
        ariaLabel="Toggle 404 eclipse dark mode"
      />

      <ContentColumn>
        <NotFoundHero
          isDarkText={isDarkText}
          showSolarSystem={showSolarSystem}
          onToggleSolarSystem={() => {
            setShowSolarSystem((prev) => !prev);
          }}
        />

        {showSolarSystem ? (
          <SolarSection>
            <SolarSystem />
          </SolarSection>
        ) : (
          <EarthShowcase>
            <Earth size={75} interactive realTimeUtc />
          </EarthShowcase>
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
