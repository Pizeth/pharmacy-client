"use client";

import AddIcon from "@mui/icons-material/Add";
import LabelIcon from "@mui/icons-material/Label";
import PauseIcon from "@mui/icons-material/Pause";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import PublicIcon from "@mui/icons-material/Public";
import RemoveIcon from "@mui/icons-material/Remove";
import RestartAltIcon from "@mui/icons-material/RestartAlt";
import SpeedIcon from "@mui/icons-material/Speed";
import TrackChangesIcon from "@mui/icons-material/TrackChanges";
import { styled } from "@mui/material";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  type BodyQuadProjection,
  clampCameraPitch,
  computeCameraState,
  formatUtcTimestamp,
  getSolarSystemBody,
  MAX_CAMERA_DISTANCE,
  MIN_OVERVIEW_DISTANCE,
  OVERVIEW_DISTANCE,
  OVERVIEW_PITCH_RAD,
  OVERVIEW_YAW_RAD,
  SOLAR_SYSTEM_BODIES,
  type SolarSystemBodyDef,
  type SolarSystemBodyId,
  type SolarSystemFocusId,
  type Vec3,
} from "./solarSystemData";
import {
  createSolarSystemWebGLRenderer,
  type SolarSystemWebGLController,
} from "./solarSystemRenderer";
import { usePrefersReducedMotion } from "./usePrefersReducedMotion";
import {
  PLANET_INERTIA_DECAY,
  PLANET_INERTIA_STOP_EPS,
  tryReleasePointerCapture,
  trySetPointerCapture,
} from "./webglUtils";

const PREFIX = "RazethSolarSystem";
const MAX_CANVAS_SIDE = 3840;
const SPEED_PRESET_COUNT = 4;

const classes = {
  root: `${PREFIX}-root`,
  stage: `${PREFIX}-stage`,
  canvas: `${PREFIX}-canvas`,
  topHud: `${PREFIX}-topHud`,
  titleGroup: `${PREFIX}-titleGroup`,
  titleRow: `${PREFIX}-titleRow`,
  title: `${PREFIX}-title`,
  subtitle: `${PREFIX}-subtitle`,
  badge: `${PREFIX}-badge`,
  controlsRow: `${PREFIX}-controlsRow`,
  controlBtn: `${PREFIX}-controlBtn`,
  bottomDock: `${PREFIX}-bottomDock`,
  focusStrip: `${PREFIX}-focusStrip`,
  focusPill: `${PREFIX}-focusPill`,
  focusDot: `${PREFIX}-focusDot`,
  hintBar: `${PREFIX}-hintBar`,
  labelLayer: `${PREFIX}-labelLayer`,
  planetLabel: `${PREFIX}-planetLabel`,
  fallbackBox: `${PREFIX}-fallbackBox`,
  fallbackGrid: `${PREFIX}-fallbackGrid`,
  fallbackCard: `${PREFIX}-fallbackCard`,
};

const omitTransientProp = (prop: PropertyKey): boolean =>
  typeof prop !== "string" || !prop.startsWith("$");

const Root = styled("section", {
  name: PREFIX,
  slot: "Root",
  shouldForwardProp: omitTransientProp,
})<{ $fullScreen?: boolean }>(({ theme, $fullScreen }) => ({
  position: "relative",
  width: $fullScreen ? "100vw" : "100%",
  maxWidth: $fullScreen ? "none" : 1600,
  height: $fullScreen ? "100dvh" : "auto",
  minHeight: $fullScreen ? "100vh" : undefined,
  margin: $fullScreen ? 0 : "0 auto",
  padding: $fullScreen ? 0 : theme.spacing(1.5, 2, 3),
  boxSizing: "border-box",
}));

const Stage = styled("div", {
  name: PREFIX,
  slot: "Stage",
  shouldForwardProp: omitTransientProp,
})<{ $fullScreen?: boolean }>(({ $fullScreen }) => ({
  position: "relative",
  width: "100%",
  height: $fullScreen ? "100%" : "min(84vh, 860px)",
  minHeight: $fullScreen ? "100dvh" : 520,
  borderRadius: $fullScreen ? 0 : 20,
  overflow: "hidden",
  border: $fullScreen ? "none" : "1px solid rgba(148, 163, 184, 0.24)",
  background:
    "radial-gradient(circle at 50% 45%, #071024 0%, #030712 65%, #02040a 100%)",
  boxShadow: $fullScreen ? "none" : "0 24px 64px rgba(0, 0, 0, 0.65)",
  touchAction: "none",
  userSelect: "none",
  outline: "none",
  "&:focus-visible": {
    borderColor: "rgba(56, 189, 248, 0.72)",
    boxShadow: $fullScreen
      ? "inset 0 0 0 2px rgba(56, 189, 248, 0.45)"
      : "0 0 0 2px rgba(56, 189, 248, 0.35), 0 24px 64px rgba(0, 0, 0, 0.65)",
  },
}));

const WebGLCanvas = styled("canvas", {
  name: PREFIX,
  slot: "Canvas",
})({
  display: "block",
  width: "100%",
  height: "100%",
});

const TopHud = styled("div", {
  name: PREFIX,
  slot: "TopHud",
  shouldForwardProp: omitTransientProp,
})<{ $fullScreen?: boolean }>(({ theme, $fullScreen }) => ({
  position: "absolute",
  top: $fullScreen ? 78 : theme.spacing(1.75),
  left: theme.spacing(1.75),
  right: theme.spacing(1.75),
  zIndex: 4,
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  justifyContent: "space-between",
  gap: theme.spacing(1.25),
  padding: theme.spacing(1.15, 1.6),
  borderRadius: 14,
  background: "rgba(6, 11, 24, 0.72)",
  border: "1px solid rgba(148, 163, 184, 0.22)",
  backdropFilter: "blur(12px)",
  pointerEvents: "auto",
  ...($fullScreen
    ? {
        [theme.breakpoints.down("sm")]: {
          top: 112,
        },
      }
    : {}),
}));

const TitleGroup = styled("div", {
  name: PREFIX,
  slot: "TitleGroup",
})({
  display: "flex",
  flexDirection: "column",
  gap: 2,
  minWidth: 0,
});

const TitleRow = styled("div", {
  name: PREFIX,
  slot: "TitleRow",
})({
  display: "flex",
  alignItems: "center",
  flexWrap: "wrap",
  gap: 8,
});

const Title = styled("h2", {
  name: PREFIX,
  slot: "Title",
})({
  margin: 0,
  fontSize: "0.98rem",
  fontWeight: 700,
  letterSpacing: "0.015em",
  color: "#f8fafc",
});

const Subtitle = styled("p", {
  name: PREFIX,
  slot: "Subtitle",
})({
  margin: 0,
  fontSize: "0.75rem",
  color: "rgba(203, 213, 225, 0.8)",
});

const Badge = styled("span", {
  name: PREFIX,
  slot: "Badge",
  shouldForwardProp: omitTransientProp,
})<{ $accent: string }>(({ $accent }) => ({
  display: "inline-flex",
  alignItems: "center",
  padding: "2px 9px",
  borderRadius: 999,
  fontSize: "0.7rem",
  fontWeight: 600,
  letterSpacing: "0.03em",
  color: $accent,
  background: "rgba(15, 23, 42, 0.78)",
  border: `1px solid ${$accent}55`,
}));

const ControlsRow = styled("div", {
  name: PREFIX,
  slot: "ControlsRow",
})({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: 6,
});

const ControlButton = styled("button", {
  name: PREFIX,
  slot: "ControlBtn",
  shouldForwardProp: omitTransientProp,
})<{ $active?: boolean }>(({ $active }) => ({
  display: "inline-flex",
  alignItems: "center",
  gap: 4,
  height: 32,
  padding: "0 10px",
  borderRadius: 9,
  border: `1px solid ${$active ? "rgba(56, 189, 248, 0.65)" : "rgba(148, 163, 184, 0.28)"}`,
  background: $active
    ? "rgba(56, 189, 248, 0.2)"
    : "rgba(15, 23, 42, 0.76)",
  color: $active ? "#bae6fd" : "#e2e8f0",
  fontSize: "0.76rem",
  fontWeight: 600,
  cursor: "pointer",
  transition: "background 140ms ease, border-color 140ms ease",
  "&:hover": {
    background: "rgba(56, 189, 248, 0.24)",
    borderColor: "rgba(125, 211, 252, 0.6)",
  },
  "&:focus-visible": {
    outline: "2px solid #38bdf8",
    outlineOffset: 1,
  },
}));

const BottomDock = styled("div", {
  name: PREFIX,
  slot: "BottomDock",
})(({ theme }) => ({
  position: "absolute",
  bottom: theme.spacing(1.75),
  left: theme.spacing(1.75),
  right: theme.spacing(1.75),
  zIndex: 4,
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: theme.spacing(0.85),
  pointerEvents: "none",
}));

const FocusStrip = styled("div", {
  name: PREFIX,
  slot: "FocusStrip",
})(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  justifyContent: "center",
  gap: 6,
  padding: theme.spacing(0.85, 1.15),
  borderRadius: 14,
  background: "rgba(6, 11, 24, 0.74)",
  border: "1px solid rgba(148, 163, 184, 0.22)",
  backdropFilter: "blur(12px)",
  pointerEvents: "auto",
}));

const FocusPill = styled("button", {
  name: PREFIX,
  slot: "FocusPill",
  shouldForwardProp: omitTransientProp,
})<{ $active: boolean; $accent: string }>(({ $active, $accent }) => ({
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  height: 29,
  padding: "0 11px",
  borderRadius: 999,
  border: `1px solid ${$active ? $accent : "rgba(148, 163, 184, 0.24)"}`,
  background: $active
    ? "rgba(30, 41, 59, 0.92)"
    : "rgba(15, 23, 42, 0.64)",
  color: $active ? "#ffffff" : "rgba(226, 232, 240, 0.85)",
  fontSize: "0.74rem",
  fontWeight: $active ? 700 : 500,
  cursor: "pointer",
  transition: "background 140ms ease, border-color 140ms ease, color 140ms ease",
  "&:hover": {
    borderColor: $accent,
    color: "#ffffff",
  },
  "&:focus-visible": {
    outline: "2px solid #38bdf8",
    outlineOffset: 1,
  },
}));

const FocusDot = styled("span", {
  name: PREFIX,
  slot: "FocusDot",
  shouldForwardProp: omitTransientProp,
})<{ $color: string }>(({ $color }) => ({
  width: 7,
  height: 7,
  borderRadius: "50%",
  backgroundColor: $color,
  boxShadow: `0 0 6px ${$color}`,
  flexShrink: 0,
}));

const HintBar = styled("div", {
  name: PREFIX,
  slot: "HintBar",
})({
  fontSize: "0.72rem",
  color: "rgba(203, 213, 225, 0.72)",
  background: "rgba(2, 6, 23, 0.56)",
  padding: "3px 12px",
  borderRadius: 999,
  border: "1px solid rgba(148, 163, 184, 0.16)",
  pointerEvents: "none",
});

const LabelLayer = styled("div", {
  name: PREFIX,
  slot: "LabelLayer",
})({
  position: "absolute",
  inset: 0,
  zIndex: 3,
  pointerEvents: "none",
  overflow: "hidden",
});

const PlanetTag = styled("button", {
  name: PREFIX,
  slot: "PlanetLabel",
  shouldForwardProp: omitTransientProp,
})<{ $accent: string }>(({ $accent }) => ({
  position: "absolute",
  top: 0,
  left: 0,
  transform: "translate3d(-9999px, -9999px, 0)",
  opacity: 0,
  display: "inline-flex",
  alignItems: "center",
  gap: 5,
  padding: "2px 8px",
  borderRadius: 999,
  border: `1px solid ${$accent}66`,
  background: "rgba(4, 10, 24, 0.72)",
  color: "#f1f5f9",
  fontSize: "0.7rem",
  fontWeight: 600,
  letterSpacing: "0.02em",
  whiteSpace: "nowrap",
  cursor: "pointer",
  pointerEvents: "auto",
  transition: "border-color 140ms ease, background 140ms ease",
  "&:hover": {
    borderColor: $accent,
    background: "rgba(15, 23, 42, 0.92)",
  },
}));

const FallbackBox = styled("div", {
  name: PREFIX,
  slot: "FallbackBox",
})(({ theme }) => ({
  position: "absolute",
  inset: 0,
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  gap: theme.spacing(2),
  padding: theme.spacing(12, 3, 14),
  textAlign: "center",
}));

const FallbackGrid = styled("div", {
  name: PREFIX,
  slot: "FallbackGrid",
})({
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
  gap: 10,
  width: "100%",
  maxWidth: 880,
});

const FallbackCard = styled("button", {
  name: PREFIX,
  slot: "FallbackCard",
  shouldForwardProp: omitTransientProp,
})<{ $accent: string }>(({ $accent }) => ({
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: 4,
  padding: "10px 12px",
  borderRadius: 12,
  border: `1px solid ${$accent}55`,
  background: "rgba(15, 23, 42, 0.76)",
  color: "#f8fafc",
  cursor: "pointer",
}));

export interface SolarSystemProps {
  className?: string;
  initialFocus?: SolarSystemFocusId;
  /** Fill 100% of the viewport edge-to-edge while keeping HUD clear of fixed top navigation. */
  fullScreen?: boolean;
}

interface TopHudProps {
  focusedBody: SolarSystemBodyDef | null;
  paused: boolean;
  speedLabel: string;
  speedAriaLabel: string;
  utcClockRef: React.RefObject<HTMLSpanElement | null>;
  showOrbits: boolean;
  showLabels: boolean;
  fullScreen: boolean;
  onTogglePause: () => void;
  onCycleSpeed: () => void;
  onToggleOrbits: () => void;
  onToggleLabels: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetView: () => void;
}

function SolarSystemTopBar({
  focusedBody,
  paused,
  speedLabel,
  speedAriaLabel,
  utcClockRef,
  showOrbits,
  showLabels,
  fullScreen,
  onTogglePause,
  onCycleSpeed,
  onToggleOrbits,
  onToggleLabels,
  onZoomIn,
  onZoomOut,
  onResetView,
}: TopHudProps) {
  const heading = focusedBody ? focusedBody.name : "Interactive 3D Solar System";
  const badgeText = focusedBody
    ? `${focusedBody.category} · ${focusedBody.axialTiltDeg}° Tilt`
    : "10 Active WebGL Worlds";
  const subtitleText = focusedBody
    ? focusedBody.summary
    : "Real-time J2000 orbits & sidereal spin · Drag to rotate 360° · Click any planet to inspect";
  const accent = focusedBody ? focusedBody.accentColor : "#38bdf8";

  return (
    <TopHud className={classes.topHud} $fullScreen={fullScreen}>
      <TitleGroup className={classes.titleGroup}>
        <TitleRow className={classes.titleRow}>
          <Title className={classes.title}>{heading}</Title>
          <Badge className={classes.badge} $accent={accent}>
            {badgeText}
          </Badge>
          <Badge
            ref={utcClockRef}
            className={classes.badge}
            $accent="#94a3b8"
            aria-label="Simulation UTC clock"
          >
            UTC Live
          </Badge>
        </TitleRow>
        <Subtitle className={classes.subtitle}>{subtitleText}</Subtitle>
      </TitleGroup>

      <ControlsRow className={classes.controlsRow}>
        <ControlButton
          type="button"
          className={classes.controlBtn}
          onClick={onTogglePause}
          aria-label={paused ? "Play orbital animation" : "Pause orbital animation"}
          $active={!paused}
        >
          {paused ? <PlayArrowIcon fontSize="small" /> : <PauseIcon fontSize="small" />}
          {paused ? "Play" : "Pause"}
        </ControlButton>

        <ControlButton
          type="button"
          className={classes.controlBtn}
          onClick={onCycleSpeed}
          aria-label={`Change orbital speed, currently ${speedAriaLabel}`}
        >
          <SpeedIcon fontSize="small" />
          {speedLabel}
        </ControlButton>

        <ControlButton
          type="button"
          className={classes.controlBtn}
          onClick={onToggleOrbits}
          aria-label={showOrbits ? "Hide orbit lines" : "Show orbit lines"}
          $active={showOrbits}
        >
          <TrackChangesIcon fontSize="small" />
          Orbits
        </ControlButton>

        <ControlButton
          type="button"
          className={classes.controlBtn}
          onClick={onToggleLabels}
          aria-label={showLabels ? "Hide planet labels" : "Show planet labels"}
          $active={showLabels}
        >
          <LabelIcon fontSize="small" />
          Labels
        </ControlButton>

        <ControlButton
          type="button"
          className={classes.controlBtn}
          onClick={onZoomIn}
          aria-label="Zoom in"
        >
          <AddIcon fontSize="small" />
        </ControlButton>

        <ControlButton
          type="button"
          className={classes.controlBtn}
          onClick={onZoomOut}
          aria-label="Zoom out"
        >
          <RemoveIcon fontSize="small" />
        </ControlButton>

        <ControlButton
          type="button"
          className={classes.controlBtn}
          onClick={onResetView}
          aria-label="Reset Solar System camera view"
        >
          <RestartAltIcon fontSize="small" />
          Reset
        </ControlButton>
      </ControlsRow>
    </TopHud>
  );
}

interface FocusBarProps {
  focusedId: SolarSystemFocusId;
  onSelectFocus: (id: SolarSystemFocusId) => void;
}

function SolarSystemFocusBar({ focusedId, onSelectFocus }: FocusBarProps) {
  return (
    <BottomDock className={classes.bottomDock}>
      <FocusStrip
        className={classes.focusStrip}
        role="toolbar"
        aria-label="Focus on a Solar System body"
      >
        <FocusPill
          type="button"
          className={classes.focusPill}
          $active={focusedId === "overview"}
          $accent="#38bdf8"
          onClick={() => {
            onSelectFocus("overview");
          }}
        >
          <PublicIcon fontSize="inherit" />
          All
        </FocusPill>

        {SOLAR_SYSTEM_BODIES.map((body) => (
          <FocusPill
            key={body.id}
            type="button"
            className={classes.focusPill}
            $active={focusedId === body.id}
            $accent={body.accentColor}
            onClick={() => {
              onSelectFocus(body.id);
            }}
          >
            <FocusDot className={classes.focusDot} $color={body.accentColor} />
            {body.name}
          </FocusPill>
        ))}
      </FocusStrip>

      <HintBar className={classes.hintBar}>
        Drag to rotate · Scroll / pinch / + − to zoom · Click a planet to fly in · Keys: Space, + −, R
      </HintBar>
    </BottomDock>
  );
}

interface LabelLayerProps {
  visible: boolean;
  labelRefs: React.MutableRefObject<Map<SolarSystemBodyId, HTMLButtonElement | null>>;
  onSelectBody: (id: SolarSystemBodyId) => void;
}

function SolarSystemLabelLayer({
  visible,
  labelRefs,
  onSelectBody,
}: LabelLayerProps) {
  if (!visible) return null;
  return (
    <LabelLayer className={classes.labelLayer} aria-hidden={false}>
      {SOLAR_SYSTEM_BODIES.map((body) => (
        <PlanetTag
          key={body.id}
          type="button"
          className={classes.planetLabel}
          $accent={body.accentColor}
          ref={(el) => {
            labelRefs.current.set(body.id, el);
          }}
          onClick={(event) => {
            event.stopPropagation();
            onSelectBody(body.id);
          }}
        >
          <FocusDot className={classes.focusDot} $color={body.accentColor} />
          {body.name}
        </PlanetTag>
      ))}
    </LabelLayer>
  );
}

function SolarSystemFallback({
  onSelectFocus,
}: {
  onSelectFocus: (id: SolarSystemFocusId) => void;
}) {
  return (
    <FallbackBox
      className={classes.fallbackBox}
      role="img"
      aria-label="Interactive 3D Solar System overview"
    >
      <Subtitle className={classes.subtitle}>
        WebGL is unavailable in this environment — displaying the Solar System roster.
      </Subtitle>
      <FallbackGrid className={classes.fallbackGrid}>
        {SOLAR_SYSTEM_BODIES.map((body) => (
          <FallbackCard
            key={body.id}
            type="button"
            className={classes.fallbackCard}
            $accent={body.accentColor}
            onClick={() => {
              onSelectFocus(body.id);
            }}
          >
            <FocusDot className={classes.focusDot} $color={body.accentColor} />
            <strong>{body.name}</strong>
            <Subtitle className={classes.subtitle}>{body.category}</Subtitle>
          </FallbackCard>
        ))}
      </FallbackGrid>
    </FallbackBox>
  );
}

interface PointerPos {
  x: number;
  y: number;
}

function getPinchDistance(pointers: Map<number, PointerPos>): number | null {
  if (pointers.size < 2) return null;
  const iter = pointers.values();
  const first = iter.next().value;
  const second = iter.next().value;
  if (!first || !second) return null;
  return Math.hypot(second.x - first.x, second.y - first.y);
}

interface SpeedPreset {
  multiplier: number;
  label: string;
  ariaLabel: string;
}

function getSpeedPreset(index: number): SpeedPreset {
  switch (index) {
    case 1:
      return { multiplier: 1000, label: "1K×", ariaLabel: "1000x speed" };
    case 2:
      return { multiplier: 100000, label: "100K×", ariaLabel: "100000x speed" };
    case 3:
      return { multiplier: 2500000, label: "2.5M×", ariaLabel: "2500000x speed" };
    case 0:
    default:
      return { multiplier: 1, label: "1× Real", ariaLabel: "1x real time" };
  }
}

function SolarSystem({
  className,
  initialFocus = "overview",
  fullScreen = false,
}: SolarSystemProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const [paused, setPaused] = useState(false);
  const [speedIndex, setSpeedIndex] = useState(0);
  const [showOrbits, setShowOrbits] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [focusedId, setFocusedId] = useState<SolarSystemFocusId>(initialFocus);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [cursorMode, setCursorMode] = useState<"grab" | "grabbing" | "pointer">(
    "grab",
  );

  const effectivePaused = paused || prefersReducedMotion;
  const speedPreset = getSpeedPreset(speedIndex);
  const speedMultiplier = speedPreset.multiplier;
  const focusedBody =
    focusedId === "overview" ? null : getSolarSystemBody(focusedId);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const utcClockRef = useRef<HTMLSpanElement | null>(null);
  const labelRefs = useRef<Map<SolarSystemBodyId, HTMLButtonElement | null>>(
    new Map(),
  );
  const scheduleFrameRef = useRef<() => void>(() => undefined);

  const uiRef = useRef({
    effectivePaused,
    speedMultiplier,
    showOrbits,
    showLabels,
    focusedId,
    fullScreen,
  });

  const simRef = useRef({
    simEpochMs: 0,
    realTimeSec: 0,
    yawRad: OVERVIEW_YAW_RAD,
    pitchRad: OVERVIEW_PITCH_RAD,
    distance:
      initialFocus === "overview"
        ? OVERVIEW_DISTANCE
        : getSolarSystemBody(initialFocus).focusDistance,
    targetDistance:
      initialFocus === "overview"
        ? OVERVIEW_DISTANCE
        : getSolarSystemBody(initialFocus).focusDistance,
    targetPos: [0, 0, 0] as [number, number, number],
    velYaw: 0,
    velPitch: 0,
    dragActive: false,
    dragMovedPx: 0,
    lastPointerX: 0,
    lastPointerY: 0,
    lastPointerTime: 0,
    activePointers: new Map<number, PointerPos>(),
    lastPinchDist: null as number | null,
    hoveredId: null as SolarSystemBodyId | null,
    projectedBodies: [] as readonly BodyQuadProjection[],
  });

  useEffect(() => {
    uiRef.current = {
      effectivePaused,
      speedMultiplier,
      showOrbits,
      showLabels,
      focusedId,
      fullScreen,
    };
    scheduleFrameRef.current();
  }, [
    effectivePaused,
    speedMultiplier,
    showOrbits,
    showLabels,
    focusedId,
    fullScreen,
  ]);

  const getMinZoom = useCallback((focus: SolarSystemFocusId): number => {
    if (focus === "overview") return MIN_OVERVIEW_DISTANCE;
    return getSolarSystemBody(focus).minZoomDistance;
  }, []);

  const applyZoomFactor = useCallback(
    (factor: number) => {
      const sim = simRef.current;
      const minD = getMinZoom(uiRef.current.focusedId);
      sim.targetDistance = Math.max(
        minD,
        Math.min(MAX_CAMERA_DISTANCE, sim.targetDistance * factor),
      );
      scheduleFrameRef.current();
    },
    [getMinZoom],
  );

  const selectFocus = useCallback((nextId: SolarSystemFocusId) => {
    setFocusedId(nextId);
    const sim = simRef.current;
    sim.velYaw = 0;
    sim.velPitch = 0;
    sim.targetDistance =
      nextId === "overview"
        ? OVERVIEW_DISTANCE
        : getSolarSystemBody(nextId).focusDistance;
    scheduleFrameRef.current();
  }, []);

  const handleResetView = useCallback(() => {
    setFocusedId("overview");
    setPaused(false);
    setSpeedIndex(0);
    const sim = simRef.current;
    sim.simEpochMs = Date.now();
    sim.yawRad = OVERVIEW_YAW_RAD;
    sim.pitchRad = OVERVIEW_PITCH_RAD;
    sim.targetDistance = OVERVIEW_DISTANCE;
    sim.velYaw = 0;
    sim.velPitch = 0;
    if (utcClockRef.current) {
      utcClockRef.current.textContent = formatUtcTimestamp(sim.simEpochMs);
    }
    scheduleFrameRef.current();
  }, []);

  useEffect(() => {
    if (webglUnavailable) return undefined;
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) return undefined;

    simRef.current.simEpochMs = Date.now();
    let lastUtcText = formatUtcTimestamp(simRef.current.simEpochMs);
    if (utcClockRef.current) {
      utcClockRef.current.textContent = lastUtcText;
    }

    let controller: SolarSystemWebGLController | null = null;
    let rafId = 0;
    let lastTime = performance.now();
    let contextLost = false;
    let viewportWidth = 800;
    let viewportHeight = 600;
    let currentDpr = 1;

    const cleanupController = () => {
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      controller?.dispose();
      controller = null;
    };

    const updatePlanetLabels = (
      projected: readonly BodyQuadProjection[],
      show: boolean,
      focus: SolarSystemFocusId,
    ) => {
      const visibleMap = new Map<SolarSystemBodyId, BodyQuadProjection>();
      for (const item of projected) {
        visibleMap.set(item.body.id, item);
      }

      for (const body of SOLAR_SYSTEM_BODIES) {
        const el = labelRefs.current.get(body.id);
        if (!el) continue;
        const proj = visibleMap.get(body.id);
        const hideBecauseZoomedIn =
          focus === body.id && proj !== undefined && proj.bodyRadiusPx > 140;
        if (!show || !proj || hideBecauseZoomedIn) {
          el.style.opacity = "0";
          el.style.pointerEvents = "none";
          continue;
        }
        const yOffset = Math.min(proj.bodyRadiusPx + 12, 92);
        const tx = Math.round(proj.screenX);
        const ty = Math.round(proj.screenY + yOffset);
        const topBound = uiRef.current.fullScreen ? 148 : 74;
        const inBounds =
          tx > 28 &&
          tx < viewportWidth - 28 &&
          ty > topBound &&
          ty < viewportHeight - 86;
        if (!inBounds) {
          el.style.opacity = "0";
          el.style.pointerEvents = "none";
          continue;
        }
        el.style.transform = `translate3d(${tx}px, ${ty}px, 0) translate(-50%, 0)`;
        el.style.opacity = focus === body.id ? "1" : "0.86";
        el.style.pointerEvents = "auto";
      }
    };

    const renderFrame = (now: number) => {
      rafId = 0;
      if (!controller || contextLost) return;

      const dt = Math.min(Math.max((now - lastTime) / 1000, 0), 0.1);
      lastTime = now;

      const ui = uiRef.current;
      const sim = simRef.current;

      if (!ui.effectivePaused) {
        sim.simEpochMs += dt * 1000 * ui.speedMultiplier;
        sim.realTimeSec += dt;
      }

      const formattedUtc = formatUtcTimestamp(sim.simEpochMs);
      if (formattedUtc !== lastUtcText) {
        lastUtcText = formattedUtc;
        if (utcClockRef.current) {
          utcClockRef.current.textContent = formattedUtc;
        }
      }

      // Smooth inertial orbit coast when not dragging
      if (!sim.dragActive) {
        if (
          Math.abs(sim.velYaw) > PLANET_INERTIA_STOP_EPS ||
          Math.abs(sim.velPitch) > PLANET_INERTIA_STOP_EPS
        ) {
          sim.yawRad += sim.velYaw * dt;
          sim.pitchRad = clampCameraPitch(sim.pitchRad + sim.velPitch * dt);
          const damping = Math.exp(-dt * PLANET_INERTIA_DECAY);
          sim.velYaw *= damping;
          sim.velPitch *= damping;
        } else {
          sim.velYaw = 0;
          sim.velPitch = 0;
        }
      }

      // Smooth exponential camera zoom & target focus transition
      const lerpAlpha = 1 - Math.exp(-dt * 7.5);
      sim.distance += (sim.targetDistance - sim.distance) * lerpAlpha;

      const camera = computeCameraState(
        sim.targetPos,
        sim.yawRad,
        sim.pitchRad,
        sim.distance,
      );

      const frame = controller.render({
        camera,
        simEpochMs: sim.simEpochMs,
        realTimeSec: sim.realTimeSec,
        showOrbits: ui.showOrbits,
        focusedId: ui.focusedId,
        hoveredId: sim.hoveredId,
        viewportWidth,
        viewportHeight,
        dpr: currentDpr,
      });

      sim.projectedBodies = frame.projectedBodies;

      // Track the focused body's live 3D position smoothly
      const desiredTarget: Vec3 =
        ui.focusedId === "overview"
          ? [0, 0, 0]
          : (frame.positions.get(ui.focusedId) ?? [0, 0, 0]);
      const targetLerp = 1 - Math.exp(-dt * 8.5);
      sim.targetPos[0] += (desiredTarget[0] - sim.targetPos[0]) * targetLerp;
      sim.targetPos[1] += (desiredTarget[1] - sim.targetPos[1]) * targetLerp;
      sim.targetPos[2] += (desiredTarget[2] - sim.targetPos[2]) * targetLerp;

      updatePlanetLabels(frame.projectedBodies, ui.showLabels, ui.focusedId);

      const targetGap = Math.hypot(
        desiredTarget[0] - sim.targetPos[0],
        desiredTarget[1] - sim.targetPos[1],
        desiredTarget[2] - sim.targetPos[2],
      );
      const isCoasting =
        Math.abs(sim.velYaw) > PLANET_INERTIA_STOP_EPS ||
        Math.abs(sim.velPitch) > PLANET_INERTIA_STOP_EPS;
      const isTransitioning =
        Math.abs(sim.targetDistance - sim.distance) > 0.02 || targetGap > 0.015;

      if (!ui.effectivePaused || sim.dragActive || isCoasting || isTransitioning) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    const scheduleFrame = () => {
      if (!controller || contextLost || rafId !== 0) return;
      lastTime = performance.now();
      rafId = window.requestAnimationFrame(renderFrame);
    };

    const mountController = (): SolarSystemWebGLController | null => {
      try {
        return createSolarSystemWebGLRenderer(canvas, () => {
          scheduleFrame();
        });
      } catch {
        return null;
      }
    };

    const syncSize = () => {
      if (!controller || contextLost) return;
      const rect = stage.getBoundingClientRect();
      viewportWidth = Math.max(1, rect.width);
      viewportHeight = Math.max(1, rect.height);
      const dpr =
        typeof window !== "undefined"
          ? Math.min(window.devicePixelRatio || 1, 2.5)
          : 1;
      currentDpr = dpr;
      const backingW = Math.min(
        MAX_CANVAS_SIDE,
        Math.max(1, Math.round(viewportWidth * dpr)),
      );
      const backingH = Math.min(
        MAX_CANVAS_SIDE,
        Math.max(1, Math.round(viewportHeight * dpr)),
      );
      controller.resize(backingW, backingH);
      scheduleFrame();
    };

    scheduleFrameRef.current = scheduleFrame;

    controller = mountController();
    if (!controller) {
      setWebglUnavailable(true);
      return undefined;
    }

    syncSize();

    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(syncSize)
        : null;
    resizeObserver?.observe(stage);

    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      const clampedDelta = Math.max(-180, Math.min(180, event.deltaY));
      applyZoomFactor(Math.exp(clampedDelta * 0.0016));
    };

    const handleContextLost = (event: Event) => {
      event.preventDefault();
      contextLost = true;
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const handleContextRestored = () => {
      contextLost = false;
      cleanupController();
      controller = mountController();
      if (!controller) {
        setWebglUnavailable(true);
        return;
      }
      syncSize();
    };

    stage.addEventListener("wheel", handleWheel, { passive: false });
    canvas.addEventListener("webglcontextlost", handleContextLost);
    canvas.addEventListener("webglcontextrestored", handleContextRestored);

    return () => {
      scheduleFrameRef.current = () => undefined;
      resizeObserver?.disconnect();
      stage.removeEventListener("wheel", handleWheel);
      canvas.removeEventListener("webglcontextlost", handleContextLost);
      canvas.removeEventListener("webglcontextrestored", handleContextRestored);
      cleanupController();
    };
  }, [webglUnavailable, applyZoomFactor]);

  const pickBodyAt = useCallback(
    (clientX: number, clientY: number): SolarSystemBodyId | null => {
      const stage = stageRef.current;
      if (!stage) return null;
      const rect = stage.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;

      for (const proj of simRef.current.projectedBodies) {
        const hitRadius = Math.max(18, proj.bodyRadiusPx * 1.18);
        if (Math.hypot(x - proj.screenX, y - proj.screenY) <= hitRadius) {
          return proj.body.id;
        }
      }
      return null;
    },
    [],
  );

  const handlePointerDown = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (webglUnavailable) return;
      if (event.pointerType === "mouse" && event.button !== 0) return;
      // Ignore drags starting on HUD buttons
      if (event.target instanceof Element && event.target.closest("button")) {
        return;
      }

      trySetPointerCapture(event.currentTarget, event.pointerId);
      const sim = simRef.current;
      sim.activePointers.set(event.pointerId, {
        x: event.clientX,
        y: event.clientY,
      });

      if (sim.activePointers.size >= 2) {
        sim.dragActive = false;
        sim.lastPinchDist = getPinchDistance(sim.activePointers);
        return;
      }

      sim.dragActive = true;
      sim.dragMovedPx = 0;
      sim.velYaw = 0;
      sim.velPitch = 0;
      sim.lastPointerX = event.clientX;
      sim.lastPointerY = event.clientY;
      sim.lastPointerTime = performance.now();
      setCursorMode("grabbing");
      scheduleFrameRef.current();
    },
    [webglUnavailable],
  );

  const handlePointerMove = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (webglUnavailable) return;
      const sim = simRef.current;

      if (sim.activePointers.has(event.pointerId)) {
        sim.activePointers.set(event.pointerId, {
          x: event.clientX,
          y: event.clientY,
        });
      }

      // Two-finger pinch zoom
      if (sim.activePointers.size >= 2) {
        const nextDist = getPinchDistance(sim.activePointers);
        if (nextDist && sim.lastPinchDist && sim.lastPinchDist > 8) {
          applyZoomFactor(sim.lastPinchDist / nextDist);
        }
        sim.lastPinchDist = nextDist;
        return;
      }

      if (!sim.dragActive) {
        const hovered = pickBodyAt(event.clientX, event.clientY);
        if (hovered !== sim.hoveredId) {
          sim.hoveredId = hovered;
          setCursorMode(hovered ? "pointer" : "grab");
          scheduleFrameRef.current();
        }
        return;
      }

      const now = performance.now();
      const dtSec = Math.max(0.008, (now - sim.lastPointerTime) / 1000);
      const dx = event.clientX - sim.lastPointerX;
      const dy = event.clientY - sim.lastPointerY;
      sim.lastPointerX = event.clientX;
      sim.lastPointerY = event.clientY;
      sim.lastPointerTime = now;
      sim.dragMovedPx += Math.hypot(dx, dy);

      const dYaw = -dx * 0.0062;
      const dPitch = dy * 0.0056;
      sim.yawRad += dYaw;
      sim.pitchRad = clampCameraPitch(sim.pitchRad + dPitch);

      const instVelYaw = Math.max(-5.0, Math.min(5.0, dYaw / dtSec));
      const instVelPitch = Math.max(-4.0, Math.min(4.0, dPitch / dtSec));
      sim.velYaw = sim.velYaw * 0.45 + instVelYaw * 0.55;
      sim.velPitch = sim.velPitch * 0.45 + instVelPitch * 0.55;
      scheduleFrameRef.current();
    },
    [webglUnavailable, applyZoomFactor, pickBodyAt],
  );

  const handlePointerEnd = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (webglUnavailable) return;
      const sim = simRef.current;
      tryReleasePointerCapture(event.currentTarget, event.pointerId);
      sim.activePointers.delete(event.pointerId);
      sim.lastPinchDist = getPinchDistance(sim.activePointers);

      if (!sim.dragActive) return;
      sim.dragActive = false;

      if (sim.dragMovedPx < 6) {
        sim.velYaw = 0;
        sim.velPitch = 0;
        const picked = pickBodyAt(event.clientX, event.clientY);
        if (picked) {
          selectFocus(picked);
        }
      } else if (performance.now() - sim.lastPointerTime > 80) {
        sim.velYaw = 0;
        sim.velPitch = 0;
      }

      setCursorMode(sim.hoveredId ? "pointer" : "grab");
      scheduleFrameRef.current();
    },
    [webglUnavailable, pickBodyAt, selectFocus],
  );

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      const sim = simRef.current;
      switch (event.key) {
        case "+":
        case "=":
          event.preventDefault();
          applyZoomFactor(0.8);
          break;
        case "-":
        case "_":
          event.preventDefault();
          applyZoomFactor(1.25);
          break;
        case " ":
          event.preventDefault();
          setPaused((prev) => !prev);
          break;
        case "r":
        case "R":
          event.preventDefault();
          handleResetView();
          break;
        case "ArrowLeft":
          event.preventDefault();
          sim.yawRad -= 0.14;
          scheduleFrameRef.current();
          break;
        case "ArrowRight":
          event.preventDefault();
          sim.yawRad += 0.14;
          scheduleFrameRef.current();
          break;
        case "ArrowUp":
          event.preventDefault();
          sim.pitchRad = clampCameraPitch(sim.pitchRad + 0.1);
          scheduleFrameRef.current();
          break;
        case "ArrowDown":
          event.preventDefault();
          sim.pitchRad = clampCameraPitch(sim.pitchRad - 0.1);
          scheduleFrameRef.current();
          break;
        default:
          break;
      }
    },
    [applyZoomFactor, handleResetView],
  );

  return (
    <Root
      className={className ? `${classes.root} ${className}` : classes.root}
      $fullScreen={fullScreen}
      aria-label="Interactive 3D Solar System"
    >
      <Stage
        ref={stageRef}
        className={classes.stage}
        $fullScreen={fullScreen}
        tabIndex={0}
        style={{ cursor: cursorMode }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onKeyDown={handleKeyDown}
      >
        <SolarSystemTopBar
          focusedBody={focusedBody}
          paused={paused}
          speedLabel={speedPreset.label}
          speedAriaLabel={speedPreset.ariaLabel}
          utcClockRef={utcClockRef}
          showOrbits={showOrbits}
          showLabels={showLabels}
          fullScreen={fullScreen}
          onTogglePause={() => {
            setPaused((prev) => !prev);
          }}
          onCycleSpeed={() => {
            setSpeedIndex((prev) => (prev + 1) % SPEED_PRESET_COUNT);
          }}
          onToggleOrbits={() => {
            setShowOrbits((prev) => !prev);
          }}
          onToggleLabels={() => {
            setShowLabels((prev) => !prev);
          }}
          onZoomIn={() => {
            applyZoomFactor(0.76);
          }}
          onZoomOut={() => {
            applyZoomFactor(1.32);
          }}
          onResetView={handleResetView}
        />

        {webglUnavailable ? (
          <SolarSystemFallback onSelectFocus={selectFocus} />
        ) : (
          <WebGLCanvas
            ref={canvasRef}
            className={classes.canvas}
            role="img"
            aria-label="Interactive 3D Solar System canvas"
          />
        )}

        {!webglUnavailable && (
          <SolarSystemLabelLayer
            visible={showLabels}
            labelRefs={labelRefs}
            onSelectBody={selectFocus}
          />
        )}

        <SolarSystemFocusBar
          focusedId={focusedId}
          onSelectFocus={selectFocus}
        />
      </Stage>
    </Root>
  );
}

export default SolarSystem;
