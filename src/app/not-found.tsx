"use client";

import TV from "@/components/effect/customs/tv/tv";
import SolarSystem from "@/components/effect/planets/SolarSystem";
import EclipseThemeToggle from "@/components/effect/themes/EclipseThemeToggle";
import { interpolateEclipseBackdropColor } from "@/components/effect/themes/eclipseVortex";
import { styled } from "@mui/material/styles";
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
  position: "absolute",
  inset: 0,
  pointerEvents: "none",
  zIndex: 0,
});

const ContentColumn = styled("div", {
  name: PREFIX,
  slot: "ContentColumn",
})({
  position: "relative",
  zIndex: 12,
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
  gap: theme.spacing(2),
  width: "100%",
  maxWidth: 960,
  padding: theme.spacing(1, 3, 3),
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

const ToggleStack = styled("div", {
  name: PREFIX,
  slot: "ToggleStack",
})({
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: 10,
  marginTop: 4,
});

const ToggleCaption = styled("span", {
  name: PREFIX,
  slot: "ToggleCaption",
  shouldForwardProp: omitTransientProp,
})<{ $isDark: boolean }>(({ $isDark }) => ({
  fontSize: "0.78rem",
  fontWeight: 600,
  letterSpacing: "0.06em",
  textTransform: "uppercase",
  color: $isDark ? "rgba(226, 232, 240, 0.72)" : "rgba(68, 64, 60, 0.74)",
  transition: "color 320ms ease",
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

const SolarSection = styled("div", {
  name: PREFIX,
  slot: "SolarSection",
})({
  width: "100%",
});

interface NotFoundHeroProps {
  eclipseEnabled: boolean;
  isDarkText: boolean;
  onToggleEclipse: (checked: boolean) => void;
  onProgressChange: (progress: number) => void;
}

function NotFoundHero({
  eclipseEnabled,
  isDarkText,
  onToggleEclipse,
  onProgressChange,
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

      <ToggleStack>
        <EclipseThemeToggle
          checked={eclipseEnabled}
          onChange={onToggleEclipse}
          onProgressChange={onProgressChange}
          height={74}
          ariaLabel="Toggle 404 solar eclipse and 3D Solar System effect"
        />
        <ToggleCaption $isDark={isDarkText}>
          {eclipseEnabled
            ? "Eclipse Effect Active · Drag or Click to Switch"
            : "Daylight Mode · Click or Drag to Trigger Eclipse"}
        </ToggleCaption>
      </ToggleStack>

      <HomeLink href="/admin" $isDark={isDarkText}>
        GO BACK HOME
      </HomeLink>
    </TopHero>
  );
}

export function NotFoundUI() {
  const [eclipseEnabled, setEclipseEnabled] = useState(true);
  const [eclipseProgress, setEclipseProgress] = useState(1);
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

      <ContentColumn>
        <NotFoundHero
          eclipseEnabled={eclipseEnabled}
          isDarkText={isDarkText}
          onToggleEclipse={setEclipseEnabled}
          onProgressChange={setEclipseProgress}
        />

        {eclipseEnabled && (
          <SolarSection>
            <SolarSystem />
          </SolarSection>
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
