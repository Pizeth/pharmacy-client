"use client";

import { styled } from "@mui/material";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import Earth, { EarthSvg } from "./earth";
import Jupiter from "./jupiter";
import Mars from "./mars";
import Mercury from "./mercury";
import Moon from "./moon";
import Neptune from "./neptune";
import Saturn from "./saturn";
import Sun from "./sun";
import Uranus from "./uranus";
import Venus from "./venus";

const PREFIX = "RazethEarthComparison";
const DEG_TO_RAD = Math.PI / 180;
const DEFAULT_SUN_ANGLE_DEG = -53;
const DEFAULT_AXIAL_TILT = 23.44;
const FULL_VIEW_PLANET_SIZE = 90;

const ShowcaseRoot = styled("section", {
  name: PREFIX,
  slot: "Root",
  overridesResolver: (_props, styles) => styles.root,
})(({ theme }) => ({
  position: "relative",
  zIndex: 30,
  width: "100%",
  maxWidth: 1600,
  margin: "0 auto",
  padding: theme.spacing(2, 2.5, 6),
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(3),
}));

const StickyBar = styled("div", {
  name: PREFIX,
  slot: "ControlBar",
  overridesResolver: (_props, styles) => styles.controlBar,
})(({ theme }) => ({
  position: "sticky",
  top: 12,
  zIndex: 45,
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(1.25),
  padding: theme.spacing(1.5, 2),
  borderRadius: 16,
  backgroundColor: "rgba(9, 13, 24, 0.86)",
  border: "1px solid rgba(148, 163, 184, 0.24)",
  backdropFilter: "blur(14px)",
  color: "#f1f5f9",
}));

const TopBarRow = styled("div", {
  name: PREFIX,
  slot: "TopBarRow",
})(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  justifyContent: "space-between",
  gap: theme.spacing(1.5),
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
  fontSize: "1.02rem",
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
  padding: "6px 12px",
  borderRadius: 8,
  cursor: "pointer",
  transition: "background-color 150ms ease, border-color 150ms ease",
  "&:hover": {
    backgroundColor: "rgba(148, 163, 184, 0.22)",
    borderColor: "rgba(56, 189, 248, 0.5)",
  },
}));

const JumpNav = styled("nav", {
  name: PREFIX,
  slot: "JumpNav",
})(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: theme.spacing(0.75),
  paddingTop: theme.spacing(0.75),
  borderTop: "1px solid rgba(148, 163, 184, 0.14)",
}));

const JumpLink = styled("a", {
  name: PREFIX,
  slot: "JumpLink",
})(() => ({
  fontSize: "0.74rem",
  fontWeight: 500,
  color: "#cbd5e1",
  textDecoration: "none",
  padding: "4px 10px",
  borderRadius: 999,
  backgroundColor: "rgba(148, 163, 184, 0.1)",
  border: "1px solid rgba(148, 163, 184, 0.18)",
  transition: "background-color 150ms ease, color 150ms ease",
  "&:hover": {
    backgroundColor: "rgba(56, 189, 248, 0.2)",
    borderColor: "rgba(56, 189, 248, 0.45)",
    color: "#f8fafc",
  },
}));

const EarthTwoWayGrid = styled("div", {
  name: PREFIX,
  slot: "Grid",
})(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: theme.spacing(2.5),
  [theme.breakpoints.down("md")]: {
    gridTemplateColumns: "1fr",
  },
}));

const ComparisonCard = styled("article", {
  name: PREFIX,
  slot: "Card",
})(() => ({
  display: "flex",
  flexDirection: "column",
  borderRadius: 18,
  backgroundColor: "rgba(8, 12, 22, 0.84)",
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
  padding: theme.spacing(1.5, 2),
  borderBottom: "1px solid rgba(148, 163, 184, 0.16)",
}));

const CardTitle = styled("div", {
  name: PREFIX,
  slot: "CardTitle",
})(() => ({
  display: "flex",
  alignItems: "center",
  gap: 8,
  fontSize: "0.9rem",
  fontWeight: 600,
  color: "#f8fafc",
}));

type BadgeTone = "star" | "svg" | "webgl" | "rocky" | "ice";

function getBadgeColors(tone: BadgeTone): { bg: string; fg: string } {
  switch (tone) {
    case "star":
      return { bg: "rgba(251, 146, 60, 0.2)", fg: "#fb923c" };
    case "svg":
      return { bg: "rgba(52, 211, 153, 0.18)", fg: "#34d399" };
    case "webgl":
      return { bg: "rgba(56, 189, 248, 0.18)", fg: "#38bdf8" };
    case "rocky":
      return { bg: "rgba(245, 158, 11, 0.18)", fg: "#fbbf24" };
    case "ice":
      return { bg: "rgba(103, 232, 249, 0.18)", fg: "#67e8f9" };
    default:
      return { bg: "rgba(56, 189, 248, 0.18)", fg: "#38bdf8" };
  }
}

const Badge = styled("span", {
  name: PREFIX,
  slot: "Badge",
  shouldForwardProp: (prop: string) => prop !== "tone",
})<{ tone: BadgeTone }>(({ tone }) => {
  const colors = getBadgeColors(tone);
  return {
    fontSize: "0.68rem",
    fontWeight: 600,
    padding: "2px 8px",
    borderRadius: 999,
    letterSpacing: "0.02em",
    backgroundColor: colors.bg,
    color: colors.fg,
  };
});

const TechMeta = styled("span", {
  name: PREFIX,
  slot: "TechMeta",
})(() => ({
  fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
  fontSize: "0.72rem",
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
  padding: theme.spacing(3, 2),
  position: "relative",
  overflow: "hidden",
}));

const CardFooter = styled("div", {
  name: PREFIX,
  slot: "CardFooter",
})(({ theme }) => ({
  padding: theme.spacing(1.1, 2),
  borderTop: "1px solid rgba(148, 163, 184, 0.16)",
  fontSize: "0.74rem",
  color: "#94a3b8",
}));

const FullViewSection = styled("article", {
  name: PREFIX,
  slot: "FullViewSection",
})(({ theme }) => ({
  minHeight: "100vh",
  width: "100%",
  scrollMarginTop: 108,
  display: "flex",
  flexDirection: "column",
  justifyContent: "space-between",
  borderRadius: 24,
  backgroundColor: "rgba(5, 8, 16, 0.86)",
  border: "1px solid rgba(148, 163, 184, 0.18)",
  backdropFilter: "blur(10px)",
  overflow: "hidden",
  padding: theme.spacing(0),
}));

const FullViewStage = styled("div", {
  name: PREFIX,
  slot: "FullViewStage",
})(({ theme }) => ({
  flex: 1,
  width: "100%",
  minHeight: "calc(100vh - 110px)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: theme.spacing(2),
  position: "relative",
}));

const PlaceholderOrb = styled("div", {
  name: PREFIX,
  slot: "PlaceholderOrb",
})(() => ({
  width: `${FULL_VIEW_PLANET_SIZE}vmin`,
  maxWidth: "100%",
  aspectRatio: "1 / 1",
  borderRadius: "50%",
  background:
    "radial-gradient(circle at 35% 35%, rgba(56, 189, 248, 0.12), rgba(15, 23, 42, 0.45) 68%, transparent 72%)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  color: "#64748b",
  fontSize: "0.82rem",
  fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
}));

const JUMP_ITEMS = [
  { id: "planet-earth", label: "Earth (2-Way)" },
  { id: "planet-sun", label: "Sun" },
  { id: "planet-mercury", label: "Mercury" },
  { id: "planet-venus", label: "Venus" },
  { id: "planet-moon", label: "Moon" },
  { id: "planet-mars", label: "Mars" },
  { id: "planet-jupiter", label: "Jupiter" },
  { id: "planet-saturn", label: "Saturn" },
  { id: "planet-uranus", label: "Uranus" },
  { id: "planet-neptune", label: "Neptune" },
] as const;

interface ComparisonControlsProps {
  sunAngleDeg: number;
  axialTilt: number;
  paused: boolean;
  onSunAngleChange: (value: number) => void;
  onAxialTiltChange: (value: number) => void;
  onTogglePause: () => void;
  onReset: () => void;
}

function ComparisonControlSliders({
  sunAngleDeg,
  axialTilt,
  paused,
  onSunAngleChange,
  onAxialTiltChange,
  onTogglePause,
  onReset,
}: ComparisonControlsProps) {
  return (
    <ControlsRow>
      <SliderLabel>
        Sun Angle
        <RangeInput
          type="range"
          min={-180}
          max={180}
          step={1}
          value={sunAngleDeg}
          onChange={(event) => {
            onSunAngleChange(Number(event.target.value));
          }}
          aria-label="Sun angle in degrees"
        />
        <Readout>{sunAngleDeg}°</Readout>
      </SliderLabel>

      <SliderLabel>
        Earth Tilt
        <RangeInput
          type="range"
          min={-35}
          max={35}
          step={0.5}
          value={axialTilt}
          onChange={(event) => {
            onAxialTiltChange(Number(event.target.value));
          }}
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
  );
}

function ComparisonControls(props: ComparisonControlsProps) {
  return (
    <StickyBar>
      <TopBarRow>
        <TitleGroup>
          <Heading>
            Solar System Showcase — 2-Way Earth + 100% Full-View Planets
          </Heading>
          <Subheading>
            Sun Angle &amp; Pause sync all worlds · Drag any WebGL planet to
            spin or tilt · Zoom freely
          </Subheading>
        </TitleGroup>

        <ComparisonControlSliders {...props} />
      </TopBarRow>

      <JumpNav aria-label="Solar System planet jump links">
        {JUMP_ITEMS.map((item) => (
          <JumpLink key={item.id} href={`#${item.id}`}>
            {item.label}
          </JumpLink>
        ))}
      </JumpNav>
    </StickyBar>
  );
}

interface ComparisonPanelProps {
  title: string;
  badge: string;
  tone: BadgeTone;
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

interface FullViewPlanetPanelProps {
  sectionId: string;
  title: string;
  badge: string;
  tone: BadgeTone;
  meta: string;
  footer: string;
  eager?: boolean;
  children: ReactNode;
}

/**
 * Full-viewport (100% view size) planet stage that activates its WebGL canvas only
 * when near the viewport via IntersectionObserver, preventing browser WebGL context
 * limits while keeping every planet crisp at full screen.
 */
function FullViewPlanetPanel({
  sectionId,
  title,
  badge,
  tone,
  meta,
  footer,
  eager = false,
  children,
}: FullViewPlanetPanelProps) {
  const hostRef = useRef<HTMLElement | null>(null);
  const [inView, setInView] = useState(
    () => eager || typeof IntersectionObserver === "undefined",
  );

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return undefined;
    const node = hostRef.current;
    if (!node) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          setInView(entry.isIntersecting);
        }
      },
      { rootMargin: "600px 0px" },
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
    };
  }, []);

  return (
    <FullViewSection ref={hostRef} id={sectionId}>
      <CardHeader>
        <CardTitle>
          <span>{title}</span>
          <Badge tone={tone}>{badge}</Badge>
        </CardTitle>
        <TechMeta>{meta}</TechMeta>
      </CardHeader>

      <FullViewStage>
        {inView ? children : <PlaceholderOrb>{title}</PlaceholderOrb>}
      </FullViewStage>

      <CardFooter>{footer}</CardFooter>
    </FullViewSection>
  );
}

interface SolarSystemFullViewListProps {
  sunDirection: readonly [number, number, number];
  paused: boolean;
}

function SolarSystemFullViewList({
  sunDirection,
  paused,
}: SolarSystemFullViewListProps) {
  return (
    <>
      <FullViewPlanetPanel
        sectionId="planet-sun"
        title="Sun"
        badge="G-Type Star"
        tone="star"
        meta="4K SDO · Subtle Convection · Animated Corona"
        footer="4K NASA SDO photosphere with subtle convective plasma shimmer · Magnetic limb prominences & coronal plumes"
        eager
      >
        <Sun size={FULL_VIEW_PLANET_SIZE} paused={paused} interactive />
      </FullViewPlanetPanel>

      <FullViewPlanetPanel
        sectionId="planet-mercury"
        title="Mercury"
        badge="NASA MESSENGER"
        tone="rocky"
        meta="Dark LRM · Volcanic Plains · Lommel-Seeliger"
        footer="MESSENGER dark charcoal LRM & warm Caloris volcanic plains · Eroded craters & young ray systems · Smooth 1:1 drag"
      >
        <Mercury
          size={FULL_VIEW_PLANET_SIZE}
          sunDirection={sunDirection}
          paused={paused}
          interactive
        />
      </FullViewPlanetPanel>

      <FullViewPlanetPanel
        sectionId="planet-venus"
        title="Venus"
        badge="Terrestrial"
        tone="rocky"
        meta="Super-Rotating Sulfuric Clouds"
        footer="Mariner 10 / Akatsuki Y-chevron Rossby waves · Dense golden-cream atmospheric scattering"
      >
        <Venus
          size={FULL_VIEW_PLANET_SIZE}
          sunDirection={sunDirection}
          paused={paused}
          interactive
        />
      </FullViewPlanetPanel>

      <FullViewPlanetPanel
        sectionId="planet-moon"
        title="Moon"
        badge="NASA LRO 4K"
        tone="svg"
        meta="8K→4K Albedo · Lommel-Seeliger · Earthshine"
        footer="Un-cropped NASA LRO global mosaic · High-frequency crater normal relief · Cool Earthshine"
      >
        <Moon
          size={FULL_VIEW_PLANET_SIZE}
          sunDirection={sunDirection}
          paused={paused}
          interactive
        />
      </FullViewPlanetPanel>

      <FullViewPlanetPanel
        sectionId="planet-mars"
        title="Mars"
        badge="NASA MGS/Viking 4K"
        tone="rocky"
        meta="Seamless 4K · Dusty Atmo · Polar Caps"
        footer="Seamless un-cropped Mars global mosaic · Olympus Mons & Valles Marineris relief · Polar CO₂ ice caps"
      >
        <Mars
          size={FULL_VIEW_PLANET_SIZE}
          sunDirection={sunDirection}
          paused={paused}
          interactive
        />
      </FullViewPlanetPanel>

      <FullViewPlanetPanel
        sectionId="planet-jupiter"
        title="Jupiter"
        badge="Cassini / Juno 4K"
        tone="webgl"
        meta="True Latitude 4K · Oblate 0.935 · Zonal Shear"
        footer="Un-squeezed full-latitude Cassini mosaic with Juno polar caps · Great Red Spot · Micro-turbulence"
      >
        <Jupiter
          size={FULL_VIEW_PLANET_SIZE}
          sunDirection={sunDirection}
          paused={paused}
          interactive
        />
      </FullViewPlanetPanel>

      <FullViewPlanetPanel
        sectionId="planet-saturn"
        title="Saturn"
        badge="Cassini / Hubble 3D"
        tone="webgl"
        meta="Hexagon Vortex · Anti-Aliased D/C/B/A/F Rings"
        footer="Cassini natural-color bands & Ribbon wave · North polar hexagon · Huygens/Encke/Keeler gaps · Mutual 3D shadows"
      >
        <Saturn
          size={FULL_VIEW_PLANET_SIZE}
          sunDirection={sunDirection}
          paused={paused}
          interactive
        />
      </FullViewPlanetPanel>

      <FullViewPlanetPanel
        sectionId="planet-uranus"
        title="Uranus"
        badge="JWST NIRCam · 2024"
        tone="ice"
        meta="97.77° Tilt · Polar Cap & Storms · 13 Rings"
        footer="JWST seasonal north polar cap & dark collar lane · Bright convective storms · Zeta through Epsilon vertical rings"
      >
        <Uranus
          size={FULL_VIEW_PLANET_SIZE}
          sunDirection={sunDirection}
          paused={paused}
          interactive
        />
      </FullViewPlanetPanel>

      <FullViewPlanetPanel
        sectionId="planet-neptune"
        title="Neptune"
        badge="Voyager / JWST · 2024"
        tone="ice"
        meta="Deep Cerulean · GDS & Wizard's Eye · Cirrus"
        footer="Deep marine azure bands · Great Dark Spot & Scooter · JWST equatorial band & polar cloud ring · Methane cirrus"
      >
        <Neptune
          size={FULL_VIEW_PLANET_SIZE}
          sunDirection={sunDirection}
          paused={paused}
          interactive
        />
      </FullViewPlanetPanel>
    </>
  );
}

export interface EarthComparisonProps {
  /** Shared maximum Earth stage size in `vmin` units (responsively capped to card width). */
  planetSize?: number;
}

function EarthComparison({ planetSize = 46 }: EarthComparisonProps) {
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
    <ShowcaseRoot aria-label="Earth comparison and full-view Solar System showcase">
      <ComparisonControls
        sunAngleDeg={sunAngleDeg}
        axialTilt={axialTilt}
        paused={paused}
        onSunAngleChange={setSunAngleDeg}
        onAxialTiltChange={setAxialTilt}
        onTogglePause={() => {
          setPaused((prev) => !prev);
        }}
        onReset={handleReset}
      />

      <EarthTwoWayGrid id="planet-earth">
        <ComparisonPanel
          title="1. Improved Pure SVG"
          badge="feDisplacementMap"
          tone="svg"
          meta="Pure Vector SVG Warp · sRGB"
          footer="Pure SVG orthographic warp · 3D ellipse terminator · Ocean glint · Black Marble city lights"
        >
          <EarthSvg
            size={planetSize}
            axialTilt={axialTilt}
            sunDirection={sunDirection}
            paused={paused}
          />
        </ComparisonPanel>

        <ComparisonPanel
          title="2. Improved WebGL"
          badge="NASA Blue Marble"
          tone="webgl"
          meta="WebGL2 · ACES · 4K/2K"
          footer="ACES linear · Relief shading · Cloud parallax & shadows · Rayleigh atmosphere · Drag to spin"
        >
          <Earth
            size={planetSize}
            axialTilt={axialTilt}
            sunDirection={sunDirection}
            paused={paused}
            interactive
          />
        </ComparisonPanel>
      </EarthTwoWayGrid>

      <SolarSystemFullViewList sunDirection={sunDirection} paused={paused} />
    </ShowcaseRoot>
  );
}

export default EarthComparison;
