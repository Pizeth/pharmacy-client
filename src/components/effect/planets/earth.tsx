"use client";

import { styled } from "@mui/material";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  createEarthWebGLRenderer,
  type EarthWebGLController,
} from "./earthRenderer";
import EarthSvg from "./earthSvg";
import {
  computeRealTimeEarthView,
  type RealTimeEarthView,
} from "./solarSystemData";
import { usePrefersReducedMotion } from "./usePrefersReducedMotion";
import {
  clampPlanetPitch,
  computePlanetCanvasSide,
  PLANET_INERTIA_DECAY,
  PLANET_INERTIA_STOP_EPS,
  projectPlanetDragDelta,
  tryReleasePointerCapture,
  trySetPointerCapture,
} from "./webglUtils";

const PREFIX = "RazethPlanetEarth";
const DEG_TO_RAD = Math.PI / 180;
const TWO_PI = Math.PI * 2;
const REAL_TIME_EARTH_SOLAR_DAY_SEC = 86400;
const REAL_TIME_EARTH_CLOUD_DAY_SEC = 76000;
const DEFAULT_SUN_DIRECTION: readonly [number, number, number] = [
  -0.78, 0.22, 0.58,
];

export interface EarthProps {
  /** Overall stage max size in `vmin` units (responsively fits parent container without clipping). */
  size?: number;
  /** Full rotation period in seconds (default 90s, or 86400s when `realTimeUtc` is enabled). */
  rotationDuration?: number;
  /** Cloud shell full rotation period in seconds (slightly faster than surface for atmospheric parallax). */
  cloudDuration?: number;
  /** Earth's axial obliquity in degrees (default 23.44°). */
  axialTilt?: number;
  /** Viewer latitude pitch in degrees (positive tilts the northern hemisphere slightly toward the viewer). */
  viewerPitch?: number;
  /** Starting sub-camera longitude in degrees East (default 22°E). */
  initialLongitude?: number;
  /** Normalized or unnormalized view-space sun vector [x, y, z]. */
  sunDirection?: readonly [number, number, number];
  /** Align starting longitude, day/night terminator, seasonal sun tilt, and rotation speed to real-time UTC. */
  realTimeUtc?: boolean;
  /** Pause rotation animation (also respects `prefers-reduced-motion`). */
  paused?: boolean;
  /** Optional pointer drag to spin the globe interactively (WebGL mode). */
  interactive?: boolean;
  /** Increment this counter to smoothly snap Earth back to its default starting longitude and tilt angle. */
  resetToken?: number;
  /** Rendering engine preference: "auto" or "webgl" uses WebGL with SVG fallback if unavailable. */
  renderer?: "auto" | "webgl" | "svg";
  className?: string;
}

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
}));

const EarthStage = styled("div", {
  name: PREFIX,
  slot: "Content",
  shouldForwardProp: (prop: string) => prop !== "interactive",
  overridesResolver: (_props, styles) => styles.content,
})<{ interactive: boolean }>(({ interactive }) => ({
  position: "relative",
  width: "100%",
  height: "100%",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  userSelect: "none",
  cursor: interactive ? "grab" : "default",
  touchAction: interactive ? "none" : "auto",
  "&:active": {
    cursor: interactive ? "grabbing" : "default",
  },
}));

const EarthCanvas = styled("canvas", {
  name: PREFIX,
  slot: "Canvas",
  shouldForwardProp: (prop: string) => prop !== "ready",
  overridesResolver: (_props, styles) => styles.canvas,
})<{ ready: boolean }>(({ ready }) => ({
  display: "block",
  width: "100%",
  height: "100%",
  opacity: ready ? 1 : 0.92,
  transition: "opacity 320ms ease-out",
}));

function Earth({
  size = 90,
  rotationDuration,
  cloudDuration,
  axialTilt = 23.44,
  viewerPitch = 10,
  initialLongitude = 22,
  sunDirection = DEFAULT_SUN_DIRECTION,
  realTimeUtc = false,
  paused = false,
  interactive = false,
  resetToken = 0,
  renderer = "auto",
  className,
}: EarthProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [texturesReady, setTexturesReady] = useState(false);
  const [svgUtcView, setSvgUtcView] = useState<RealTimeEarthView | null>(null);
  const prefersReducedMotion = usePrefersReducedMotion();

  const resolvedRotationDuration =
    rotationDuration ?? (realTimeUtc ? REAL_TIME_EARTH_SOLAR_DAY_SEC : 90);
  const resolvedCloudDuration =
    cloudDuration ?? (realTimeUtc ? REAL_TIME_EARTH_CLOUD_DAY_SEC : 74);
  const resolvedInitialLongitude =
    realTimeUtc && svgUtcView ? svgUtcView.initialLongitudeDeg : initialLongitude;
  const resolvedSunDirection =
    realTimeUtc && svgUtcView ? svgUtcView.sunDirection : sunDirection;

  const effectivePaused = paused || prefersReducedMotion;
  const useSvg = renderer === "svg" || webglUnavailable;

  const configRef = useRef({
    rotationDuration: resolvedRotationDuration,
    cloudDuration: resolvedCloudDuration,
    axialTilt,
    viewerPitch,
    sunDirection,
    effectivePaused,
  });

  const stateRef = useRef({
    rotationRad: -initialLongitude * DEG_TO_RAD,
    cloudRotationRad: -(initialLongitude - 14) * DEG_TO_RAD,
    pitchOffsetRad: 0,
    velLon: 0,
    velPitch: 0,
    dragActive: false,
    lastPointerX: 0,
    lastPointerY: 0,
    lastPointerTime: 0,
    readyBlend: 0,
  });

  const scheduleFrameRef = useRef<() => void>(() => undefined);

  // Sync updated initialLongitude prop when not in realTimeUtc mode
  const prevLongitudeRef = useRef(initialLongitude);
  useEffect(() => {
    if (realTimeUtc || prevLongitudeRef.current === initialLongitude) return;
    prevLongitudeRef.current = initialLongitude;
    stateRef.current.rotationRad = -initialLongitude * DEG_TO_RAD;
    stateRef.current.cloudRotationRad = -(initialLongitude - 14) * DEG_TO_RAD;
    scheduleFrameRef.current();
  }, [initialLongitude, realTimeUtc]);

  // Reset manual drag rotation, pitch, and coasting inertia back to default position & angle
  const prevResetTokenRef = useRef(resetToken);
  useEffect(() => {
    if (prevResetTokenRef.current === resetToken) return;
    prevResetTokenRef.current = resetToken;
    if (realTimeUtc) {
      const view = computeRealTimeEarthView(Date.now(), axialTilt, viewerPitch);
      configRef.current.sunDirection = view.sunDirection;
      stateRef.current.rotationRad = -view.initialLongitudeDeg * DEG_TO_RAD;
      stateRef.current.cloudRotationRad =
        -(view.initialLongitudeDeg - 14) * DEG_TO_RAD;
    } else {
      stateRef.current.rotationRad = -initialLongitude * DEG_TO_RAD;
      stateRef.current.cloudRotationRad = -(initialLongitude - 14) * DEG_TO_RAD;
    }
    stateRef.current.pitchOffsetRad = 0;
    stateRef.current.velLon = 0;
    stateRef.current.velPitch = 0;
    stateRef.current.dragActive = false;
    scheduleFrameRef.current();
  }, [resetToken, realTimeUtc, axialTilt, viewerPitch, initialLongitude]);

  useEffect(() => {
    configRef.current = {
      rotationDuration: resolvedRotationDuration,
      cloudDuration: resolvedCloudDuration,
      axialTilt,
      viewerPitch,
      sunDirection: realTimeUtc ? configRef.current.sunDirection : sunDirection,
      effectivePaused,
    };
    scheduleFrameRef.current();
  }, [
    resolvedRotationDuration,
    resolvedCloudDuration,
    axialTilt,
    viewerPitch,
    sunDirection,
    realTimeUtc,
    effectivePaused,
  ]);

  // Align Earth's starting day/night terminator & seasonal sun tilt to fresh live UTC on mount
  useEffect(() => {
    if (!realTimeUtc) return undefined;
    const view = computeRealTimeEarthView(Date.now(), axialTilt, viewerPitch);
    configRef.current.sunDirection = view.sunDirection;
    stateRef.current.rotationRad = -view.initialLongitudeDeg * DEG_TO_RAD;
    stateRef.current.cloudRotationRad =
      -(view.initialLongitudeDeg - 14) * DEG_TO_RAD;
    stateRef.current.pitchOffsetRad = 0;
    scheduleFrameRef.current();

    if (!useSvg) return undefined;
    const raf = window.requestAnimationFrame(() => {
      setSvgUtcView(view);
    });
    return () => {
      window.cancelAnimationFrame(raf);
    };
  }, [realTimeUtc, axialTilt, viewerPitch, useSvg]);

  useEffect(() => {
    if (useSvg) return undefined;
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) return undefined;

    let controller: EarthWebGLController | null = null;
    let rafId = 0;
    let lastTime = performance.now();
    let contextLost = false;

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

      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;

      const cfg = configRef.current;
      const st = stateRef.current;

      if (!st.dragActive) {
        if (
          Math.abs(st.velLon) > PLANET_INERTIA_STOP_EPS ||
          Math.abs(st.velPitch) > PLANET_INERTIA_STOP_EPS
        ) {
          st.rotationRad = (st.rotationRad + st.velLon * dt) % TWO_PI;
          st.cloudRotationRad = (st.cloudRotationRad + st.velLon * dt) % TWO_PI;
          st.pitchOffsetRad = clampPlanetPitch(
            st.pitchOffsetRad + st.velPitch * dt,
          );
          const damping = Math.exp(-dt * PLANET_INERTIA_DECAY);
          st.velLon *= damping;
          st.velPitch *= damping;
        } else {
          st.velLon = 0;
          st.velPitch = 0;
        }

        if (!cfg.effectivePaused) {
          const groundOmega =
            cfg.rotationDuration > 0 ? TWO_PI / cfg.rotationDuration : 0;
          const cloudOmega =
            cfg.cloudDuration > 0 ? TWO_PI / cfg.cloudDuration : 0;
          st.rotationRad = (st.rotationRad + groundOmega * dt) % TWO_PI;
          st.cloudRotationRad = (st.cloudRotationRad + cloudOmega * dt) % TWO_PI;
        }
      }

      if (controller.isTexturesLoaded() && st.readyBlend < 1) {
        st.readyBlend = Math.min(1, st.readyBlend + dt * 3.5);
      }

      controller.render({
        rotationRad: st.rotationRad,
        cloudRotationRad: st.cloudRotationRad,
        axialTiltRad: cfg.axialTilt * DEG_TO_RAD,
        pitchRad: clampPlanetPitch(
          cfg.viewerPitch * DEG_TO_RAD + st.pitchOffsetRad,
        ),
        sunDirection: cfg.sunDirection,
        texturesReady: st.readyBlend,
      });

      const isCoasting =
        Math.abs(st.velLon) > PLANET_INERTIA_STOP_EPS ||
        Math.abs(st.velPitch) > PLANET_INERTIA_STOP_EPS;
      const needsContinuousFrames =
        !cfg.effectivePaused ||
        st.dragActive ||
        isCoasting ||
        (controller.isTexturesLoaded() && st.readyBlend < 1);

      if (needsContinuousFrames) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    const scheduleFrame = () => {
      if (!controller || contextLost || rafId !== 0) return;
      lastTime = performance.now();
      rafId = window.requestAnimationFrame(renderFrame);
    };

    const mountController = (): EarthWebGLController | null => {
      try {
        return createEarthWebGLRenderer(
          canvas,
          () => {
            setTexturesReady(true);
            scheduleFrame();
          },
          () => {
            cleanupController();
            setWebglUnavailable(true);
          },
        );
      } catch {
        return null;
      }
    };

    const syncSize = () => {
      if (!controller || contextLost) return;
      const side = computePlanetCanvasSide(stage.getBoundingClientRect());
      controller.resize(side, side);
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
      stateRef.current.readyBlend = 0;
      setTexturesReady(false);
      controller = mountController();
      if (!controller) {
        setWebglUnavailable(true);
        return;
      }
      syncSize();
    };

    canvas.addEventListener("webglcontextlost", handleContextLost);
    canvas.addEventListener("webglcontextrestored", handleContextRestored);

    return () => {
      scheduleFrameRef.current = () => undefined;
      resizeObserver?.disconnect();
      canvas.removeEventListener("webglcontextlost", handleContextLost);
      canvas.removeEventListener("webglcontextrestored", handleContextRestored);
      cleanupController();
    };
  }, [useSvg]);

  const handlePointerDown = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (!interactive || useSvg) return;
      if (event.pointerType === "mouse" && event.button !== 0) return;
      trySetPointerCapture(event.currentTarget, event.pointerId);
      stateRef.current.dragActive = true;
      stateRef.current.velLon = 0;
      stateRef.current.velPitch = 0;
      stateRef.current.lastPointerX = event.clientX;
      stateRef.current.lastPointerY = event.clientY;
      stateRef.current.lastPointerTime = performance.now();
      scheduleFrameRef.current();
    },
    [interactive, useSvg],
  );

  const handlePointerMove = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (!interactive || useSvg || !stateRef.current.dragActive) return;
      const now = performance.now();
      const dtSec = Math.max(
        0.008,
        (now - stateRef.current.lastPointerTime) / 1000,
      );
      const dx = event.clientX - stateRef.current.lastPointerX;
      const dy = event.clientY - stateRef.current.lastPointerY;
      stateRef.current.lastPointerX = event.clientX;
      stateRef.current.lastPointerY = event.clientY;
      stateRef.current.lastPointerTime = now;

      const { dLon, dPitch } = projectPlanetDragDelta(
        dx,
        dy,
        configRef.current.axialTilt,
        stageRef.current?.getBoundingClientRect(),
      );
      stateRef.current.rotationRad =
        (stateRef.current.rotationRad + dLon) % TWO_PI;
      stateRef.current.cloudRotationRad =
        (stateRef.current.cloudRotationRad + dLon) % TWO_PI;
      stateRef.current.pitchOffsetRad = clampPlanetPitch(
        stateRef.current.pitchOffsetRad + dPitch,
      );

      const instVelLon = Math.max(-5.5, Math.min(5.5, dLon / dtSec));
      const instVelPitch = Math.max(-4.0, Math.min(4.0, dPitch / dtSec));
      stateRef.current.velLon =
        stateRef.current.velLon * 0.45 + instVelLon * 0.55;
      stateRef.current.velPitch =
        stateRef.current.velPitch * 0.45 + instVelPitch * 0.55;
      scheduleFrameRef.current();
    },
    [interactive, useSvg],
  );

  const handlePointerEnd = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (!interactive || useSvg || !stateRef.current.dragActive) return;
      tryReleasePointerCapture(event.currentTarget, event.pointerId);
      stateRef.current.dragActive = false;
      if (performance.now() - stateRef.current.lastPointerTime > 80) {
        stateRef.current.velLon = 0;
        stateRef.current.velPitch = 0;
      }
      scheduleFrameRef.current();
    },
    [interactive, useSvg],
  );

  if (useSvg) {
    return (
      <EarthSvg
        size={size}
        rotationDuration={resolvedRotationDuration}
        cloudDuration={resolvedCloudDuration}
        axialTilt={axialTilt}
        viewerPitch={viewerPitch}
        initialLongitude={resolvedInitialLongitude}
        sunDirection={resolvedSunDirection}
        paused={effectivePaused}
        className={className}
      />
    );
  }

  return (
    <Root size={size} className={className}>
      <EarthStage
        ref={stageRef}
        interactive={interactive}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
      >
        <EarthCanvas
          ref={canvasRef}
          id="earth"
          role="img"
          aria-label="Rotating planet Earth"
          ready={texturesReady}
        />
      </EarthStage>
    </Root>
  );
}

export { EarthSvg };
export default Earth;
