"use client";

import { styled } from "@mui/material";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import {
  type CelestialBodyKind,
  type CelestialWebGLController,
  createCelestialWebGLRenderer,
  PLANET_TEXTURE_URLS,
} from "./celestialRenderer";
import { computeSvgLightingGeometry } from "./earthSvg";
import { usePrefersReducedMotion } from "./usePrefersReducedMotion";
import { computePlanetCanvasSide } from "./webglUtils";

const PREFIX = "RazethCelestialBody";
const DEG_TO_RAD = Math.PI / 180;
const TWO_PI = Math.PI * 2;
const DEFAULT_SUN_DIRECTION: readonly [number, number, number] = [
  -0.78, 0.22, 0.58,
];

export interface CelestialBodyProps {
  bodyKind: CelestialBodyKind;
  textureUrl: string | null;
  label: string;
  canvasId: string;
  /** Maximum square stage size in `vmin` units (responsively fits parent width without clipping). */
  size?: number;
  /** Full rotation period in seconds. */
  rotationDuration?: number;
  /** Axial obliquity in degrees. */
  axialTilt?: number;
  /** Viewer latitude pitch in degrees. */
  viewerPitch?: number;
  /** Starting sub-camera longitude in degrees East. */
  initialLongitude?: number;
  /** View-space sun vector [x, y, z]. */
  sunDirection?: readonly [number, number, number];
  /** Pause rotation (also respects `prefers-reduced-motion`). */
  paused?: boolean;
  /** Optional pointer drag to spin/tilt the celestial body. */
  interactive?: boolean;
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

const Stage = styled("div", {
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

const CelestialCanvas = styled("canvas", {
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

const FallbackSvg = styled("svg", {
  name: PREFIX,
  slot: "Fallback",
})(() => ({
  display: "block",
  width: "100%",
  height: "100%",
  overflow: "visible",
}));

function getFallbackBaseColor(bodyKind: CelestialBodyKind): string {
  switch (bodyKind) {
    case "sun":
      return "#ff7b1c";
    case "mercury":
      return "#5f5c58";
    case "venus":
      return "#dfb772";
    case "moon":
      return "#8c8e94";
    case "mars":
      return "#b44f2c";
    case "jupiter":
      return "#c8a47c";
    case "saturn":
      return "#d6be8a";
    case "uranus":
      return "#88dce6";
    case "neptune":
      return "#2858c8";
  }
}

interface FallbackDefsProps {
  clipId: string;
  warpId: string;
  patId: string;
  blurId: string;
  hasRings: boolean;
  textureUrl: string | null;
  rotationDuration: number;
}

function CelestialFallbackDefs({
  clipId,
  warpId,
  patId,
  blurId,
  hasRings,
  textureUrl,
  rotationDuration,
}: FallbackDefsProps) {
  return (
    <defs>
      <clipPath id={clipId}>
        <circle cx="50" cy="50" r={hasRings ? 26 : 48} />
      </clipPath>
      <filter
        id={warpId}
        x="0"
        y="0"
        width="100"
        height="100"
        filterUnits="userSpaceOnUse"
        primitiveUnits="userSpaceOnUse"
        colorInterpolationFilters="sRGB"
      >
        <feImage
          href={PLANET_TEXTURE_URLS.sphereDisplace}
          x="0"
          y="0"
          width="100"
          height="100"
          preserveAspectRatio="none"
          result="sphereMap"
        />
        <feDisplacementMap
          in="SourceGraphic"
          in2="sphereMap"
          scale="84"
          xChannelSelector="R"
          yChannelSelector="G"
        />
      </filter>
      <filter id={blurId} x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur stdDeviation="5.5" />
      </filter>
      {textureUrl && (
        <pattern
          id={patId}
          patternUnits="userSpaceOnUse"
          patternContentUnits="userSpaceOnUse"
          x="0"
          y="0"
          width="200"
          height="100"
        >
          {rotationDuration > 0 && (
            <animate
              attributeName="x"
              from="0"
              to="200"
              dur={`${rotationDuration}s`}
              repeatCount="indefinite"
            />
          )}
          <image
            x="0"
            y="0"
            width="200"
            height="100"
            href={textureUrl}
            preserveAspectRatio="none"
          />
        </pattern>
      )}
    </defs>
  );
}

interface FallbackProps {
  bodyKind: CelestialBodyKind;
  textureUrl: string | null;
  label: string;
  axialTilt: number;
  sunDirection: readonly [number, number, number];
  rotationDuration: number;
  paused: boolean;
}

function CelestialSvgFallback({
  bodyKind,
  textureUrl,
  label,
  axialTilt,
  sunDirection,
  rotationDuration,
  paused,
}: FallbackProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const uid = useId().replace(/:/g, "");
  const geo = computeSvgLightingGeometry(sunDirection);
  const isSun = bodyKind === "sun";
  const hasRings = bodyKind === "saturn" || bodyKind === "uranus";
  const isUranus = bodyKind === "uranus";

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    if (paused) {
      if (typeof svg.pauseAnimations === "function") svg.pauseAnimations();
    } else if (typeof svg.unpauseAnimations === "function") {
      svg.unpauseAnimations();
    }
  }, [paused]);

  const clipId = `${PREFIX}-${uid}-clip`;
  const warpId = `${PREFIX}-${uid}-warp`;
  const patId = `${PREFIX}-${uid}-pat`;
  const blurId = `${PREFIX}-${uid}-blur`;

  return (
    <FallbackSvg
      ref={svgRef}
      viewBox="-12 -12 124 124"
      role="img"
      aria-label={label}
    >
      <CelestialFallbackDefs
        clipId={clipId}
        warpId={warpId}
        patId={patId}
        blurId={blurId}
        hasRings={hasRings}
        textureUrl={textureUrl}
        rotationDuration={rotationDuration}
      />

      {hasRings && (
        <ellipse
          cx="50"
          cy="50"
          rx={isUranus ? 48 : 54}
          ry={isUranus ? 13 : 16}
          fill="none"
          stroke={
            isUranus
              ? "rgba(180, 224, 238, 0.58)"
              : "rgba(218, 198, 158, 0.72)"
          }
          strokeWidth={isUranus ? 3 : 10}
          transform={`rotate(${axialTilt}, 50, 50)`}
        />
      )}

      <g clipPath={`url(#${clipId})`} style={{ isolation: "isolate" }}>
        <circle
          cx="50"
          cy="50"
          r={hasRings ? 26 : 48}
          fill={getFallbackBaseColor(bodyKind)}
        />
        {textureUrl && (
          <rect
            x="0"
            y="0"
            width="100"
            height="100"
            fill={`url(#${patId})`}
            transform={`rotate(${axialTilt}, 50, 50)`}
            filter={`url(#${warpId})`}
          />
        )}
        {!isSun && (
          <path
            d={geo.nightPathD}
            fill="rgb(3, 5, 14)"
            opacity="0.94"
            transform={`rotate(${geo.sunAngleDeg.toFixed(2)}, 50, 50)`}
            filter={`url(#${blurId})`}
            style={{ mixBlendMode: "multiply" }}
          />
        )}
      </g>
    </FallbackSvg>
  );
}

interface TextureLifecycleState {
  forUrl: string | null;
  webglUnavailable: boolean;
  texturesReady: boolean;
}

const MAX_PITCH_RAD = 1.35;
const INERTIA_DECAY = 5.4;
const INERTIA_STOP_EPS = 0.002;

function CelestialBody({
  bodyKind,
  textureUrl,
  label,
  canvasId,
  size = 50,
  rotationDuration = 75,
  axialTilt = 0,
  viewerPitch = 8,
  initialLongitude = 0,
  sunDirection = DEFAULT_SUN_DIRECTION,
  paused = false,
  interactive = false,
  className,
}: CelestialBodyProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [lifecycle, setLifecycle] = useState<TextureLifecycleState>({
    forUrl: textureUrl,
    webglUnavailable: false,
    texturesReady: textureUrl === null,
  });

  // Automatically reset fallback/ready status when textureUrl prop changes
  const webglUnavailable =
    lifecycle.forUrl === textureUrl ? lifecycle.webglUnavailable : false;
  const texturesReady =
    lifecycle.forUrl === textureUrl
      ? lifecycle.texturesReady
      : textureUrl === null;

  const prefersReducedMotion = usePrefersReducedMotion();
  const effectivePaused = paused || prefersReducedMotion;

  const configRef = useRef({
    bodyKind,
    rotationDuration,
    axialTilt,
    viewerPitch,
    sunDirection,
    effectivePaused,
  });

  const stateRef = useRef({
    rotationRad: -initialLongitude * DEG_TO_RAD,
    timeSec: 0,
    pitchOffsetRad: 0,
    velLon: 0,
    velPitch: 0,
    dragActive: false,
    lastPointerX: 0,
    lastPointerY: 0,
    lastPointerTime: 0,
    readyBlend: textureUrl === null ? 1 : 0,
  });

  const scheduleFrameRef = useRef<() => void>(() => undefined);

  const prevLongitudeRef = useRef(initialLongitude);
  useEffect(() => {
    if (prevLongitudeRef.current === initialLongitude) return;
    prevLongitudeRef.current = initialLongitude;
    stateRef.current.rotationRad = -initialLongitude * DEG_TO_RAD;
    scheduleFrameRef.current();
  }, [initialLongitude]);

  useEffect(() => {
    configRef.current = {
      bodyKind,
      rotationDuration,
      axialTilt,
      viewerPitch,
      sunDirection,
      effectivePaused,
    };
    scheduleFrameRef.current();
  }, [
    bodyKind,
    rotationDuration,
    axialTilt,
    viewerPitch,
    sunDirection,
    effectivePaused,
  ]);

  useEffect(() => {
    if (webglUnavailable) return undefined;
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) return undefined;

    stateRef.current.readyBlend = textureUrl === null ? 1 : 0;

    let controller: CelestialWebGLController | null = null;
    let rafId = 0;
    let lastTime = performance.now();
    let scheduleFrame: () => void = () => undefined;

    const cleanupController = () => {
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      controller?.dispose();
      controller = null;
    };

    const markUnavailable = () => {
      cleanupController();
      setLifecycle({
        forUrl: textureUrl,
        webglUnavailable: true,
        texturesReady: false,
      });
    };

    const mountController = (): CelestialWebGLController | null => {
      try {
        return createCelestialWebGLRenderer(
          canvas,
          textureUrl,
          () => {
            setLifecycle({
              forUrl: textureUrl,
              webglUnavailable: false,
              texturesReady: true,
            });
            scheduleFrame();
          },
          markUnavailable,
        );
      } catch {
        return null;
      }
    };

    const syncSize = () => {
      if (!controller) return;
      const side = computePlanetCanvasSide(stage.getBoundingClientRect());
      controller.resize(side, side);
      scheduleFrame();
    };

    const renderFrame = (now: number) => {
      rafId = 0;
      if (!controller) return;

      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;

      const cfg = configRef.current;
      const st = stateRef.current;

      if (!st.dragActive) {
        // Apply smooth inertial coast after pointer release
        if (
          Math.abs(st.velLon) > INERTIA_STOP_EPS ||
          Math.abs(st.velPitch) > INERTIA_STOP_EPS
        ) {
          st.rotationRad = (st.rotationRad + st.velLon * dt) % TWO_PI;
          st.pitchOffsetRad = Math.max(
            -MAX_PITCH_RAD,
            Math.min(MAX_PITCH_RAD, st.pitchOffsetRad + st.velPitch * dt),
          );
          const damping = Math.exp(-dt * INERTIA_DECAY);
          st.velLon *= damping;
          st.velPitch *= damping;
        } else {
          st.velLon = 0;
          st.velPitch = 0;
        }

        if (!cfg.effectivePaused) {
          const omega =
            cfg.rotationDuration > 0 ? TWO_PI / cfg.rotationDuration : 0;
          st.rotationRad = (st.rotationRad + omega * dt) % TWO_PI;
          st.timeSec += dt;
        }
      }

      if (controller.isTexturesLoaded() && st.readyBlend < 1) {
        st.readyBlend = Math.min(1, st.readyBlend + dt * 3.5);
      }

      const clampedPitchRad = Math.max(
        -MAX_PITCH_RAD,
        Math.min(
          MAX_PITCH_RAD,
          cfg.viewerPitch * DEG_TO_RAD + st.pitchOffsetRad,
        ),
      );

      controller.render({
        bodyKind: cfg.bodyKind,
        rotationRad: st.rotationRad,
        timeSec: st.timeSec,
        axialTiltRad: cfg.axialTilt * DEG_TO_RAD,
        pitchRad: clampedPitchRad,
        sunDirection: cfg.sunDirection,
        texturesReady: st.readyBlend,
      });

      const isCoasting =
        Math.abs(st.velLon) > INERTIA_STOP_EPS ||
        Math.abs(st.velPitch) > INERTIA_STOP_EPS;
      const needsContinuousFrames =
        !cfg.effectivePaused ||
        st.dragActive ||
        isCoasting ||
        (controller.isTexturesLoaded() && st.readyBlend < 1);

      if (needsContinuousFrames) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    scheduleFrame = () => {
      if (!controller || rafId !== 0) return;
      lastTime = performance.now();
      rafId = window.requestAnimationFrame(renderFrame);
    };

    scheduleFrameRef.current = scheduleFrame;

    controller = mountController();
    if (!controller) {
      markUnavailable();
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
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const handleContextRestored = () => {
      cleanupController();
      stateRef.current.readyBlend = textureUrl === null ? 1 : 0;
      setLifecycle({
        forUrl: textureUrl,
        webglUnavailable: false,
        texturesReady: textureUrl === null,
      });
      controller = mountController();
      if (!controller) {
        markUnavailable();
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
  }, [textureUrl, webglUnavailable]);

  const handlePointerDown = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (!interactive || webglUnavailable) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      stateRef.current.dragActive = true;
      stateRef.current.velLon = 0;
      stateRef.current.velPitch = 0;
      stateRef.current.lastPointerX = event.clientX;
      stateRef.current.lastPointerY = event.clientY;
      stateRef.current.lastPointerTime = performance.now();
      scheduleFrameRef.current();
    },
    [interactive, webglUnavailable],
  );

  const handlePointerMove = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (!interactive || webglUnavailable || !stateRef.current.dragActive) {
        return;
      }
      const now = performance.now();
      const dtSec = Math.max(0.008, (now - stateRef.current.lastPointerTime) / 1000);
      const dx = event.clientX - stateRef.current.lastPointerX;
      const dy = event.clientY - stateRef.current.lastPointerY;
      stateRef.current.lastPointerX = event.clientX;
      stateRef.current.lastPointerY = event.clientY;
      stateRef.current.lastPointerTime = now;

      // Scale radians to the planet's on-screen radius so surface tracks 1:1 under cursor
      const rect = stageRef.current?.getBoundingClientRect();
      const minDim = rect ? Math.min(rect.width, rect.height) : 0;
      const radPerPx = minDim > 40 ? 2.4 / minDim : 0.0075;

      // Project screen drag into the planet's tilted roll axis so dragging always follows the cursor
      const tiltRad = configRef.current.axialTilt * DEG_TO_RAD;
      const cosT = Math.cos(tiltRad);
      const sinT = Math.sin(tiltRad);
      const dLon = (dx * cosT + dy * sinT) * radPerPx;
      const dPitch = (-dx * sinT + dy * cosT) * radPerPx * 0.9;

      stateRef.current.rotationRad =
        (stateRef.current.rotationRad + dLon) % TWO_PI;
      stateRef.current.pitchOffsetRad = Math.max(
        -MAX_PITCH_RAD,
        Math.min(MAX_PITCH_RAD, stateRef.current.pitchOffsetRad + dPitch),
      );

      // Exponentially smoothed release velocity for natural inertial coast
      const instVelLon = Math.max(-5.5, Math.min(5.5, dLon / dtSec));
      const instVelPitch = Math.max(-4.0, Math.min(4.0, dPitch / dtSec));
      stateRef.current.velLon = stateRef.current.velLon * 0.45 + instVelLon * 0.55;
      stateRef.current.velPitch =
        stateRef.current.velPitch * 0.45 + instVelPitch * 0.55;

      scheduleFrameRef.current();
    },
    [interactive, webglUnavailable],
  );

  const handlePointerEnd = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (!interactive || webglUnavailable || !stateRef.current.dragActive) {
        return;
      }
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
      stateRef.current.dragActive = false;
      // Clear velocity if the user paused their pointer before releasing
      if (performance.now() - stateRef.current.lastPointerTime > 80) {
        stateRef.current.velLon = 0;
        stateRef.current.velPitch = 0;
      }
      scheduleFrameRef.current();
    },
    [interactive, webglUnavailable],
  );

  return (
    <Root size={size} className={className}>
      <Stage
        ref={stageRef}
        interactive={interactive && !webglUnavailable}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
      >
        {webglUnavailable ? (
          <CelestialSvgFallback
            bodyKind={bodyKind}
            textureUrl={textureUrl}
            label={label}
            axialTilt={axialTilt}
            sunDirection={sunDirection}
            rotationDuration={rotationDuration}
            paused={effectivePaused}
          />
        ) : (
          <CelestialCanvas
            ref={canvasRef}
            id={canvasId}
            role="img"
            aria-label={label}
            ready={texturesReady}
          />
        )}
      </Stage>
    </Root>
  );
}

export default CelestialBody;
