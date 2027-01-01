"use client";

import AddIcon from "@mui/icons-material/Add";
import Brightness2Icon from "@mui/icons-material/Brightness2";
import PublicIcon from "@mui/icons-material/Public";
import RemoveIcon from "@mui/icons-material/Remove";
import RestartAltIcon from "@mui/icons-material/RestartAlt";
import TrackChangesIcon from "@mui/icons-material/TrackChanges";
import { styled } from "@mui/material";
import { useCallback, useEffect, useRef, useState } from "react";
import Earth from "./earth";
import {
  type BodyQuadProjection,
  clampCameraPitch,
  computeCameraState,
  computeSolarSystemPositions,
  getSolarSystemBody,
  J2000_EPOCH_MS,
  SOLAR_FOV_TAN_HALF,
  type SolarSystemBodyId,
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

const PREFIX = "RazethEarthMoonSystem";
const MAX_CANVAS_SIDE = 3840;
/** 1000x real astronomical speed: Earth rotates in ~86.2s (classic pace) while the Moon orbits smoothly. */
const EARTH_MOON_SPEED_MULTIPLIER = 1000;
const DEFAULT_PITCH_RAD = 0.2;
const DEFAULT_DESKTOP_DISTANCE = 4.6;
const MAX_EARTH_MOON_DISTANCE = 16;
const DARK_ORBIT_TINT: readonly [number, number, number, number] = [
  0.68, 0.82, 0.98, 0.34,
];
const LIGHT_ORBIT_TINT: readonly [number, number, number, number] = [
  0.22, 0.34, 0.52, 0.44,
];

const omitTransientProp = (prop: PropertyKey): boolean =>
  typeof prop !== "string" || !prop.startsWith("$");

const Root = styled("section", {
  name: PREFIX,
  slot: "Root",
  shouldForwardProp: omitTransientProp,
})<{ $fullScreen?: boolean }>(({ $fullScreen }) => ({
  position: "relative",
  width: $fullScreen ? "100vw" : "100%",
  maxWidth: $fullScreen ? "none" : 1120,
  height: $fullScreen ? "100dvh" : "auto",
  minHeight: $fullScreen ? "100vh" : undefined,
  margin: $fullScreen ? 0 : "0 auto",
  background: "transparent",
  boxSizing: "border-box",
}));

const Stage = styled("div", {
  name: PREFIX,
  slot: "Stage",
  shouldForwardProp: omitTransientProp,
})<{ $fullScreen?: boolean }>(({ $fullScreen }) => ({
  position: "relative",
  width: "100%",
  height: $fullScreen ? "100%" : "min(68vh, 640px)",
  minHeight: $fullScreen ? "100dvh" : 380,
  background: "transparent",
  touchAction: "none",
  userSelect: "none",
  outline: "none",
  "&:focus-visible": {
    outline: "2px solid rgba(56, 189, 248, 0.55)",
    outlineOffset: -2,
    borderRadius: $fullScreen ? 0 : 16,
  },
}));

const TransparentCanvas = styled("canvas", {
  name: PREFIX,
  slot: "Canvas",
})({
  display: "block",
  width: "100%",
  height: "100%",
  background: "transparent",
});

const BottomControls = styled("div", {
  name: PREFIX,
  slot: "BottomControls",
})({
  position: "absolute",
  bottom: 18,
  left: "50%",
  transform: "translateX(-50%)",
  zIndex: 4,
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  padding: "5px 8px",
  borderRadius: 999,
  backdropFilter: "blur(10px)",
  pointerEvents: "auto",
});

const ControlPill = styled("button", {
  name: PREFIX,
  slot: "ControlPill",
  shouldForwardProp: omitTransientProp,
})<{ $active?: boolean; $isDark: boolean }>(({ $active, $isDark }) => ({
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 4,
  height: 28,
  padding: "0 9px",
  borderRadius: 999,
  border: `1px solid ${
    $active
      ? "rgba(56, 189, 248, 0.72)"
      : $isDark
        ? "rgba(148, 163, 184, 0.28)"
        : "rgba(41, 37, 36, 0.22)"
  }`,
  backgroundColor: $active
    ? $isDark
      ? "rgba(14, 116, 144, 0.34)"
      : "rgba(14, 165, 233, 0.16)"
    : $isDark
      ? "rgba(15, 23, 42, 0.62)"
      : "rgba(255, 255, 255, 0.72)",
  color: $isDark ? "#f1f5f9" : "#1c1917",
  fontSize: "0.73rem",
  fontWeight: 600,
  cursor: "pointer",
  transition: "background-color 150ms ease, border-color 150ms ease",
  "&:hover": {
    borderColor: "rgba(56, 189, 248, 0.8)",
  },
  "&:focus-visible": {
    outline: "2px solid #38bdf8",
    outlineOffset: 1,
  },
}));

const FallbackWrap = styled("div", {
  name: PREFIX,
  slot: "FallbackWrap",
})({
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  width: "100%",
  padding: "8px 16px 32px",
});

type EarthMoonFocusId = "earth" | "moon";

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

function computeDefaultDistance(aspect: number): number {
  if (aspect >= 1.2) return DEFAULT_DESKTOP_DISTANCE;
  const needed = 2.65 / (SOLAR_FOV_TAN_HALF * Math.max(aspect, 0.52));
  return Math.max(DEFAULT_DESKTOP_DISTANCE, Math.min(7.8, needed));
}

function computeEveningTerminatorYaw(epochMs: number): number {
  const j2000Sec = (epochMs - J2000_EPOCH_MS) / 1000;
  const rawPositions = computeSolarSystemPositions(j2000Sec);
  const rawEarth = rawPositions.get("earth") ?? [0, 0, -14.2];
  const sunYaw = Math.atan2(-rawEarth[0], -rawEarth[2]);
  return sunYaw - 0.85;
}

interface EarthMoonDockProps {
  focusedId: EarthMoonFocusId;
  showOrbit: boolean;
  isDark: boolean;
  onFocus: (id: EarthMoonFocusId) => void;
  onToggleOrbit: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onReset: () => void;
}

function EarthMoonDock({
  focusedId,
  showOrbit,
  isDark,
  onFocus,
  onToggleOrbit,
  onZoomIn,
  onZoomOut,
  onReset,
}: EarthMoonDockProps) {
  return (
    <BottomControls
      role="toolbar"
      aria-label="Earth and Moon view controls"
      style={{
        backgroundColor: isDark
          ? "rgba(6, 11, 24, 0.55)"
          : "rgba(255, 252, 245, 0.68)",
        border: isDark
          ? "1px solid rgba(148, 163, 184, 0.22)"
          : "1px solid rgba(41, 37, 36, 0.14)",
      }}
    >
      <ControlPill
        type="button"
        $active={focusedId === "earth"}
        $isDark={isDark}
        onClick={() => {
          onFocus("earth");
        }}
        aria-label="Focus Earth"
      >
        <PublicIcon fontSize="inherit" />
        Earth
      </ControlPill>

      <ControlPill
        type="button"
        $active={focusedId === "moon"}
        $isDark={isDark}
        onClick={() => {
          onFocus("moon");
        }}
        aria-label="Focus Moon"
      >
        <Brightness2Icon fontSize="inherit" />
        Moon
      </ControlPill>

      <ControlPill
        type="button"
        $active={showOrbit}
        $isDark={isDark}
        onClick={onToggleOrbit}
        aria-label={showOrbit ? "Hide Moon orbit path" : "Show Moon orbit path"}
      >
        <TrackChangesIcon fontSize="inherit" />
      </ControlPill>

      <ControlPill
        type="button"
        $isDark={isDark}
        onClick={onZoomIn}
        aria-label="Zoom in Earth and Moon"
      >
        <AddIcon fontSize="inherit" />
      </ControlPill>

      <ControlPill
        type="button"
        $isDark={isDark}
        onClick={onZoomOut}
        aria-label="Zoom out Earth and Moon"
      >
        <RemoveIcon fontSize="inherit" />
      </ControlPill>

      <ControlPill
        type="button"
        $isDark={isDark}
        onClick={onReset}
        aria-label="Reset Earth and Moon view"
      >
        <RestartAltIcon fontSize="inherit" />
      </ControlPill>
    </BottomControls>
  );
}

export interface EarthMoonSystemProps {
  /** Adapts subtle control glass & orbit ring contrast to dark or light backdrop. */
  isDark?: boolean;
  /** Simulation speed multiplier (default 1000x so Earth completes 1 rotation in ~86s). */
  speedMultiplier?: number;
  /** Expand canvas edge-to-edge to fill 100% of the viewport while remaining transparent. */
  fullScreen?: boolean;
  className?: string;
}

function EarthMoonSystem({
  isDark = true,
  speedMultiplier = EARTH_MOON_SPEED_MULTIPLIER,
  fullScreen = false,
  className,
}: EarthMoonSystemProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const [focusedId, setFocusedId] = useState<EarthMoonFocusId>("earth");
  const [showOrbit, setShowOrbit] = useState(true);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [cursorMode, setCursorMode] = useState<"grab" | "grabbing" | "pointer">(
    "grab",
  );

  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const scheduleFrameRef = useRef<() => void>(() => undefined);

  const uiRef = useRef({
    paused: prefersReducedMotion,
    speedMultiplier,
    showOrbit,
    focusedId,
    isDark,
  });

  const simRef = useRef({
    simEpochMs: 0,
    realTimeSec: 0,
    defaultYawRad: -0.85,
    yawRad: -0.85,
    pitchRad: DEFAULT_PITCH_RAD,
    distance: DEFAULT_DESKTOP_DISTANCE,
    targetDistance: DEFAULT_DESKTOP_DISTANCE,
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
    userZoomed: false,
    viewportAspect: 1.5,
  });

  useEffect(() => {
    uiRef.current = {
      paused: prefersReducedMotion,
      speedMultiplier,
      showOrbit,
      focusedId,
      isDark,
    };
    scheduleFrameRef.current();
  }, [prefersReducedMotion, speedMultiplier, showOrbit, focusedId, isDark]);

  const applyZoomFactor = useCallback((factor: number) => {
    const sim = simRef.current;
    const minDist = getSolarSystemBody(uiRef.current.focusedId).minZoomDistance;
    sim.userZoomed = true;
    sim.targetDistance = Math.max(
      minDist,
      Math.min(MAX_EARTH_MOON_DISTANCE, sim.targetDistance * factor),
    );
    scheduleFrameRef.current();
  }, []);

  const selectFocus = useCallback((nextId: EarthMoonFocusId) => {
    setFocusedId(nextId);
    const sim = simRef.current;
    sim.velYaw = 0;
    sim.velPitch = 0;
    sim.userZoomed = nextId === "moon";
    sim.targetDistance =
      nextId === "earth"
        ? computeDefaultDistance(sim.viewportAspect)
        : getSolarSystemBody("moon").focusDistance;
    scheduleFrameRef.current();
  }, []);

  const handleReset = useCallback(() => {
    setFocusedId("earth");
    const sim = simRef.current;
    const nowMs = Date.now();
    sim.simEpochMs = nowMs;
    sim.defaultYawRad = computeEveningTerminatorYaw(nowMs);
    sim.yawRad = sim.defaultYawRad;
    sim.pitchRad = DEFAULT_PITCH_RAD;
    sim.velYaw = 0;
    sim.velPitch = 0;
    sim.userZoomed = false;
    sim.targetDistance = computeDefaultDistance(sim.viewportAspect);
    scheduleFrameRef.current();
  }, []);

  useEffect(() => {
    if (webglUnavailable) return undefined;
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) return undefined;

    const nowMs = Date.now();
    simRef.current.simEpochMs = nowMs;
    simRef.current.defaultYawRad = computeEveningTerminatorYaw(nowMs);
    simRef.current.yawRad = simRef.current.defaultYawRad;
    simRef.current.pitchRad = DEFAULT_PITCH_RAD;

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

    const renderFrame = (now: number) => {
      rafId = 0;
      if (!controller || contextLost) return;

      const dt = Math.min(Math.max((now - lastTime) / 1000, 0), 0.1);
      lastTime = now;

      const ui = uiRef.current;
      const sim = simRef.current;

      if (!ui.paused) {
        sim.simEpochMs += dt * 1000 * ui.speedMultiplier;
        sim.realTimeSec += dt;
      }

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
        showOrbits: ui.showOrbit,
        focusedId: ui.focusedId,
        hoveredId: sim.hoveredId,
        viewportWidth,
        viewportHeight,
        dpr: currentDpr,
        orbitLineTint: ui.isDark ? DARK_ORBIT_TINT : LIGHT_ORBIT_TINT,
      });

      sim.projectedBodies = frame.projectedBodies;

      const desiredTarget: Vec3 =
        frame.positions.get(ui.focusedId) ?? [0, 0, 0];
      const targetLerp = 1 - Math.exp(-dt * 8.5);
      sim.targetPos[0] += (desiredTarget[0] - sim.targetPos[0]) * targetLerp;
      sim.targetPos[1] += (desiredTarget[1] - sim.targetPos[1]) * targetLerp;
      sim.targetPos[2] += (desiredTarget[2] - sim.targetPos[2]) * targetLerp;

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

      if (!ui.paused || sim.dragActive || isCoasting || isTransitioning) {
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
        return createSolarSystemWebGLRenderer(
          canvas,
          () => {
            scheduleFrame();
          },
          { scene: "earth-moon", transparentBackground: true },
        );
      } catch {
        return null;
      }
    };

    const syncSize = () => {
      if (!controller || contextLost) return;
      const rect = stage.getBoundingClientRect();
      viewportWidth = Math.max(1, rect.width);
      viewportHeight = Math.max(1, rect.height);
      const aspect = viewportWidth / viewportHeight;
      simRef.current.viewportAspect = aspect;
      if (!simRef.current.userZoomed && uiRef.current.focusedId === "earth") {
        const nextDist = computeDefaultDistance(aspect);
        simRef.current.targetDistance = nextDist;
        simRef.current.distance = nextDist;
      }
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
    (clientX: number, clientY: number): EarthMoonFocusId | null => {
      const stage = stageRef.current;
      if (!stage) return null;
      const rect = stage.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;

      for (const proj of simRef.current.projectedBodies) {
        if (proj.body.id !== "earth" && proj.body.id !== "moon") continue;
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
        case "r":
        case "R":
          event.preventDefault();
          handleReset();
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
    [applyZoomFactor, handleReset],
  );

  if (webglUnavailable) {
    return (
      <FallbackWrap className={className}>
        <Earth size={75} />
      </FallbackWrap>
    );
  }

  return (
    <Root
      className={className}
      $fullScreen={fullScreen}
      aria-label="Interactive 3D Earth and Moon"
    >
      <Stage
        ref={stageRef}
        $fullScreen={fullScreen}
        tabIndex={0}
        style={{ cursor: cursorMode }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onKeyDown={handleKeyDown}
      >
        <TransparentCanvas
          ref={canvasRef}
          id="earth-moon-system"
          role="img"
          aria-label="Interactive 3D Earth and orbiting Moon"
        />

        <EarthMoonDock
          focusedId={focusedId}
          showOrbit={showOrbit}
          isDark={isDark}
          onFocus={selectFocus}
          onToggleOrbit={() => {
            setShowOrbit((prev) => !prev);
          }}
          onZoomIn={() => {
            applyZoomFactor(0.76);
          }}
          onZoomOut={() => {
            applyZoomFactor(1.32);
          }}
          onReset={handleReset}
        />
      </Stage>
    </Root>
  );
}

export default EarthMoonSystem;
