"use client";

import { styled } from "@mui/material";
import { type ReactNode, useMemo, useState } from "react";
import Earth, { EarthSvg } from "./earth";
import EarthOriginal from "./earthOriginal";
import Jupiter from "./jupiter";
import Mars from "./mars";
import Moon from "./moon";
import Saturn from "./saturn";
import Sun from "./sun";

const PREFIX = "RazethEarthComparison";
const DEG_TO_RAD = Math.PI / 180;
const DEFAULT_SUN_ANGLE_DEG = -53;
const DEFAULT_AXIAL_TILT = 23.44;

const ComparisonRoot = styled("section", {
  name: PREFIX,
  slot: "Root",
  overridesResolver: (_props, styles) => styles.root,
})(({ theme }) => ({
  position: "relative",
  zIndex: 30,
  width: "100%",
  maxWidth: 1440,
  margin: "0 auto",
  padding: theme.spacing(3, 2.5, 4),
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(2),
}));

const ControlBar = styled("div", {
  name: PREFIX,
  slot: "ControlBar",
  overridesResolver: (_props, styles) => styles.controlBar,
})(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  justifyContent: "space-between",
  gap: theme.spacing(1.5),
  padding: theme.spacing(1.5, 2),
  borderRadius: 14,
  backgroundColor: "rgba(12, 16, 28, 0.82)",
  border: "1px solid rgba(148, 163, 184, 0.22)",
  backdropFilter: "blur(12px)",
  color: "#f1f5f9",
}));

const TitleGroup = styled("div", {
  name: PREFIX,
  slot: "TitleGroup",
})(() => ({
  display: "flex",
  flexDirection: "column",
  gap: 2,
}));

const Heading = styled("h2", {
  name: PREFIX,
  slot: "Heading",
})(() => ({
  margin: 0,
  fontSize: "1rem",
  fontWeight: 600,
  letterSpacing: "-0.01em",
  color: "#f8fafc",
}));

const Subheading = styled("p", {
  name: PREFIX,
  slot: "Subheading",
})(() => ({
  margin: 0,
  fontSize: "0.78rem",
  color: "#94a3b8",
}));

const ControlsRow = styled("div", {
  name: PREFIX,
  slot: "ControlsRow",
})(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: theme.spacing(1.5),
}));

const SliderLabel = styled("label", {
  name: PREFIX,
  slot: "SliderLabel",
})(() => ({
  display: "inline-flex",
  alignItems: "center",
  gap: 8,
  fontSize: "0.78rem",
  color: "#cbd5e1",
}));

const RangeInput = styled("input", {
  name: PREFIX,
  slot: "RangeInput",
})(() => ({
  width: 96,
  accentColor: "#38bdf8",
  cursor: "pointer",
}));

const Readout = styled("span", {
  name: PREFIX,
  slot: "Readout",
})(() => ({
  fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
  fontSize: "0.75rem",
  color: "#94a3b8",
  minWidth: 38,
}));

const ControlButton = styled("button", {
  name: PREFIX,
  slot: "ControlButton",
  shouldForwardProp: (prop: string) => prop !== "active",
})<{ active?: boolean }>(({ active }) => ({
  appearance: "none",
  border: active
    ? "1px solid rgba(56, 189, 248, 0.65)"
    : "1px solid rgba(148, 163, 184, 0.25)",
  backgroundColor: active
    ? "rgba(56, 189, 248, 0.2)"
    : "rgba(148, 163, 184, 0.12)",
  color: active ? "#38bdf8" : "#f1f5f9",
  fontSize: "0.78rem",
  fontWeight: 500,
  padding: "6px 11px",
  borderRadius: 8,
  cursor: "pointer",
  transition: "background-color 150ms ease, border-color 150ms ease",
  "&:hover": {
    backgroundColor: "rgba(148, 163, 184, 0.22)",
    borderColor: "rgba(56, 189, 248, 0.5)",
  },
}));

const CardsGrid = styled("div", {
  name: PREFIX,
  slot: "Grid",
})(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
  gap: theme.spacing(2),
  [theme.breakpoints.down("lg")]: {
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  },
  [theme.breakpoints.down("sm")]: {
    gridTemplateColumns: "1fr",
  },
}));

const ComparisonCard = styled("article", {
  name: PREFIX,
  slot: "Card",
})(() => ({
  display: "flex",
  flexDirection: "column",
  borderRadius: 16,
  backgroundColor: "rgba(10, 14, 24, 0.84)",
  border: "1px solid rgba(148, 163, 184, 0.2)",
  backdropFilter: "blur(10px)",
  overflow: "hidden",
}));

const CardHeader = styled("div", {
  name: PREFIX,
  slot: "CardHeader",
})(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  justifyContent: "space-between",
  gap: theme.spacing(1),
  padding: theme.spacing(1.25, 1.75),
  borderBottom: "1px solid rgba(148, 163, 184, 0.16)",
}));

const CardTitle = styled("div", {
  name: PREFIX,
  slot: "CardTitle",
})(() => ({
  display: "flex",
  alignItems: "center",
  gap: 8,
  fontSize: "0.85rem",
  fontWeight: 600,
  color: "#f8fafc",
}));

const Badge = styled("span", {
  name: PREFIX,
  slot: "Badge",
  shouldForwardProp: (prop: string) => prop !== "tone",
})<{ tone: "legacy" | "svg" | "webgl" }>(({ tone }) => ({
  fontSize: "0.68rem",
  fontWeight: 600,
  padding: "2px 8px",
  borderRadius: 999,
  letterSpacing: "0.02em",
  backgroundColor:
    tone === "legacy"
      ? "rgba(245, 158, 11, 0.18)"
      : tone === "svg"
        ? "rgba(52, 211, 153, 0.18)"
        : "rgba(56, 189, 248, 0.18)",
  color:
    tone === "legacy" ? "#fbbf24" : tone === "svg" ? "#34d399" : "#38bdf8",
}));

const TechMeta = styled("span", {
  name: PREFIX,
  slot: "TechMeta",
})(() => ({
  fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
  fontSize: "0.7rem",
  color: "#94a3b8",
}));

const PlanetStage = styled("div", {
  name: PREFIX,
  slot: "Stage",
})(({ theme }) => ({
  flex: 1,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: theme.spacing(2.5, 2),
  position: "relative",
  overflow: "hidden",
}));

const CardFooter = styled("div", {
  name: PREFIX,
  slot: "CardFooter",
})(({ theme }) => ({
  padding: theme.spacing(1, 1.75),
  borderTop: "1px solid rgba(148, 163, 184, 0.16)",
  fontSize: "0.72rem",
  color: "#94a3b8",
}));

interface ComparisonControlsProps {
  sunAngleDeg: number;
  axialTilt: number;
  paused: boolean;
  onSunAngleChange: (value: number) => void;
  onAxialTiltChange: (value: number) => void;
  onTogglePause: () => void;
  onReset: () => void;
}

function ComparisonControls({
  sunAngleDeg,
  axialTilt,
  paused,
  onSunAngleChange,
  onAxialTiltChange,
  onTogglePause,
  onReset,
}: ComparisonControlsProps) {
  return (
    <ControlBar>
      <TitleGroup>
        <Heading>Earth 3-Way Comparison</Heading>
        <Subheading>
          Pause syncs all 3 globes · Sun Angle &amp; Tilt drive the Improved SVG
          &amp; WebGL globes · Drag WebGL to spin
        </Subheading>
      </TitleGroup>

      <ControlsRow>
        <SliderLabel>
          Sun Angle
          <RangeInput
            type="range"
            min={-180}
            max={180}
            step={1}
            value={sunAngleDeg}
            onChange={(event) => onSunAngleChange(Number(event.target.value))}
            aria-label="Sun angle in degrees"
          />
          <Readout>{sunAngleDeg}°</Readout>
        </SliderLabel>

        <SliderLabel>
          Tilt
          <RangeInput
            type="range"
            min={-35}
            max={35}
            step={0.5}
            value={axialTilt}
            onChange={(event) => onAxialTiltChange(Number(event.target.value))}
            aria-label="Axial tilt in degrees"
          />
          <Readout>{axialTilt.toFixed(1)}°</Readout>
        </SliderLabel>

        <ControlButton type="button" active={paused} onClick={onTogglePause}>
          {paused ? "Play" : "Pause"}
        </ControlButton>

        <ControlButton type="button" onClick={onReset}>
          Reset
        </ControlButton>
      </ControlsRow>
    </ControlBar>
  );
}

interface ComparisonPanelProps {
  title: string;
  badge: string;
  tone: "legacy" | "svg" | "webgl";
  meta: string;
  footer: string;
  children: ReactNode;
}

function ComparisonPanel({
  title,
  badge,
  tone,
  meta,
  footer,
  children,
}: ComparisonPanelProps) {
  return (
    <ComparisonCard>
      <CardHeader>
        <CardTitle>
          <span>{title}</span>
          <Badge tone={tone}>{badge}</Badge>
        </CardTitle>
        <TechMeta>{meta}</TechMeta>
      </CardHeader>
      <PlanetStage>{children}</PlanetStage>
      <CardFooter>{footer}</CardFooter>
    </ComparisonCard>
  );
}

const SolarGrid = styled("div", {
  name: PREFIX,
  slot: "SolarGrid",
})(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "repeat(5, minmax(0, 1fr))",
  gap: theme.spacing(1.75),
  [theme.breakpoints.down("lg")]: {
    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
  },
  [theme.breakpoints.down("sm")]: {
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  },
}));

const SectionLabel = styled("h3", {
  name: PREFIX,
  slot: "SectionLabel",
})(({ theme }) => ({
  margin: theme.spacing(1, 0, 0),
  fontSize: "0.86rem",
  fontWeight: 600,
  color: "#cbd5e1",
  letterSpacing: "0.01em",
}));

interface SolarSystemShowcaseProps {
  sunDirection: readonly [number, number, number];
  paused: boolean;
}

function SolarSystemShowcase({
  sunDirection,
  paused,
}: SolarSystemShowcaseProps) {
  return (
    <>
      <SectionLabel>
        Refined Solar System — Drag any planet to spin / tilt
      </SectionLabel>
      <SolarGrid>
        <ComparisonPanel
          title="Sun"
          badge="Star"
          tone="legacy"
          meta="Corona · Eddington"
          footer="Convective plasma · Volumetric corona"
        >
          <Sun size={24} paused={paused} interactive />
        </ComparisonPanel>

        <ComparisonPanel
          title="Moon"
          badge="LRO"
          tone="svg"
          meta="Lommel-Seeliger"
          footer="Crater relief · Earthshine"
        >
          <Moon size={24} sunDirection={sunDirection} paused={paused} interactive />
        </ComparisonPanel>

        <ComparisonPanel
          title="Mars"
          badge="MRO"
          tone="legacy"
          meta="Dusty Atmo · Polar Ice"
          footer="Iron-oxide terrain · Canyon relief"
        >
          <Mars size={24} sunDirection={sunDirection} paused={paused} interactive />
        </ComparisonPanel>

        <ComparisonPanel
          title="Jupiter"
          badge="Gas Giant"
          tone="webgl"
          meta="Oblate · Zonal Shear"
          footer="Great Red Spot · Polar flattening"
        >
          <Jupiter
            size={24}
            sunDirection={sunDirection}
            paused={paused}
            interactive
          />
        </ComparisonPanel>

        <ComparisonPanel
          title="Saturn"
          badge="Ray-Traced"
          tone="webgl"
          meta="3D Rings · Mutual Shadows"
          footer="Cassini/Encke gaps · Ring shadows"
        >
          <Saturn
            size={24}
            sunDirection={sunDirection}
            paused={paused}
            interactive
          />
        </ComparisonPanel>
      </SolarGrid>
    </>
  );
}

export interface EarthComparisonProps {
  /** Shared maximum planet stage size in `vmin` units (responsively capped to card width). */
  planetSize?: number;
}

function EarthComparison({ planetSize = 36 }: EarthComparisonProps) {
  const [sunAngleDeg, setSunAngleDeg] = useState(DEFAULT_SUN_ANGLE_DEG);
  const [axialTilt, setAxialTilt] = useState(DEFAULT_AXIAL_TILT);
  const [paused, setPaused] = useState(false);

  const sunDirection = useMemo<readonly [number, number, number]>(() => {
    const rad = sunAngleDeg * DEG_TO_RAD;
    return [Math.sin(rad) * 0.97, 0.22, Math.cos(rad) * 0.97];
  }, [sunAngleDeg]);

  const handleReset = () => {
    setSunAngleDeg(DEFAULT_SUN_ANGLE_DEG);
    setAxialTilt(DEFAULT_AXIAL_TILT);
    setPaused(false);
  };

  return (
    <ComparisonRoot aria-label="Earth renderer three-way comparison">
      <ComparisonControls
        sunAngleDeg={sunAngleDeg}
        axialTilt={axialTilt}
        paused={paused}
        onSunAngleChange={setSunAngleDeg}
        onAxialTiltChange={setAxialTilt}
        onTogglePause={() => setPaused((prev) => !prev)}
        onReset={handleReset}
      />

      <CardsGrid>
        <ComparisonPanel
          title="1. Original SVG"
          badge="master"
          tone="legacy"
          meta="Legacy SVG + CSS"
          footer="Approx gradient warp · Legacy static shadow · Pause synced"
        >
          <EarthOriginal size={planetSize} paused={paused} />
        </ComparisonPanel>

        <ComparisonPanel
          title="2. Improved SVG"
          badge="feDisplacementMap"
          tone="svg"
          meta="Pure Vector SVG Warp · sRGB"
          footer="Pure SVG sphere warp · 3D ellipse terminator · Ocean glint · City lights"
        >
          <EarthSvg
            size={planetSize}
            axialTilt={axialTilt}
            sunDirection={sunDirection}
            paused={paused}
          />
        </ComparisonPanel>

        <ComparisonPanel
          title="3. Improved WebGL"
          badge="NASA Blue Marble"
          tone="webgl"
          meta="WebGL2 · ACES · 4K/2K"
          footer="ACES linear · Relief shading · Cloud parallax & shadows · Rayleigh"
        >
          <Earth
            size={planetSize}
            axialTilt={axialTilt}
            sunDirection={sunDirection}
            paused={paused}
            interactive
          />
        </ComparisonPanel>
      </CardsGrid>

      <SolarSystemShowcase sunDirection={sunDirection} paused={paused} />
    </ComparisonRoot>
  );
}

export default EarthComparison;
