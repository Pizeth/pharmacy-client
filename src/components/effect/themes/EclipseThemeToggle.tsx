"use client";

import { styled } from "@mui/material/styles";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  type CelestialWebGLController,
  createCelestialWebGLRenderer,
  PLANET_TEXTURE_URLS,
} from "../planets/celestialRenderer";
import { usePrefersReducedMotion } from "../planets/usePrefersReducedMotion";
import {
  tryReleasePointerCapture,
  trySetPointerCapture,
} from "../planets/webglUtils";
import {
  createEclipseVortexController,
  type EclipseBurstDirection,
  type EclipseVortexController,
  playEclipseTransitionSound,
} from "./eclipseVortex";

const PREFIX = "RazethEclipseToggle";
const ASPECT_RATIO = 2.12;
const MOON_TEXTURE_URL = PLANET_TEXTURE_URLS.moon;

const omitTransientProp = (prop: PropertyKey): boolean =>
  typeof prop !== "string" || !prop.startsWith("$");

const classes = {
  root: `${PREFIX}-root`,
  vortexCanvas: `${PREFIX}-vortexCanvas`,
  track: `${PREFIX}-track`,
  ambientGlow: `${PREFIX}-ambientGlow`,
  sunDisc: `${PREFIX}-sunDisc`,
  coronaRing: `${PREFIX}-coronaRing`,
  moonKnob: `${PREFIX}-moonKnob`,
  moonCanvas: `${PREFIX}-moonCanvas`,
  moonTexture: `${PREFIX}-moonTexture`,
  moonShade: `${PREFIX}-moonShade`,
};

const VortexCanvas = styled("canvas", {
  name: PREFIX,
  slot: "VortexCanvas",
})({
  position: "fixed",
  inset: 0,
  width: "100vw",
  height: "100vh",
  pointerEvents: "none",
  zIndex: 1,
});

const Root = styled("div", {
  name: PREFIX,
  slot: "Root",
  shouldForwardProp: omitTransientProp,
})<{ $floatingTopRight?: boolean }>(({ theme, $floatingTopRight }) => ({
  position: $floatingTopRight ? "fixed" : "relative",
  top: $floatingTopRight ? 16 : undefined,
  right: $floatingTopRight ? 16 : undefined,
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  zIndex: $floatingTopRight ? 40 : 20,
  ...($floatingTopRight
    ? {
        [theme.breakpoints.down("sm")]: {
          top: 12,
          right: 12,
        },
      }
    : {}),
}));

const TrackButton = styled("button", {
  name: PREFIX,
  slot: "Track",
  shouldForwardProp: omitTransientProp,
})<{ $width: number; $height: number }>(({ $width, $height }) => ({
  position: "relative",
  width: $width,
  height: $height,
  padding: 0,
  border: "none",
  borderRadius: 9999,
  cursor: "grab",
  touchAction: "none",
  userSelect: "none",
  outline: "none",
  overflow: "visible",
  background: "transparent",
  "&:active": {
    cursor: "grabbing",
  },
  "&:focus-visible": {
    boxShadow: "0 0 0 3px rgba(251, 191, 36, 0.72)",
  },
}));

const TrackGroove = styled("span", {
  name: PREFIX,
  slot: "Groove",
})({
  position: "absolute",
  inset: 0,
  borderRadius: 9999,
  pointerEvents: "none",
  overflow: "hidden",
});

const AmbientGlow = styled("span", {
  name: PREFIX,
  slot: "AmbientGlow",
})({
  position: "absolute",
  borderRadius: "50%",
  pointerEvents: "none",
  zIndex: 0,
});

const SunDisc = styled("span", {
  name: PREFIX,
  slot: "SunDisc",
})({
  position: "absolute",
  top: "50%",
  borderRadius: "50%",
  pointerEvents: "none",
  zIndex: 1,
});

const CoronaRing = styled("span", {
  name: PREFIX,
  slot: "CoronaRing",
})({
  position: "absolute",
  top: "50%",
  borderRadius: "50%",
  pointerEvents: "none",
  zIndex: 2,
});

const MoonKnob = styled("span", {
  name: PREFIX,
  slot: "MoonKnob",
})({
  position: "absolute",
  top: "50%",
  borderRadius: "50%",
  overflow: "hidden",
  pointerEvents: "none",
  zIndex: 3,
  willChange: "transform, box-shadow",
});

const MoonWebGLCanvas = styled("canvas", {
  name: PREFIX,
  slot: "MoonCanvas",
})({
  position: "absolute",
  width: "118%",
  height: "118%",
  left: "-9%",
  top: "-9%",
  display: "block",
  pointerEvents: "none",
});

const MoonTexture = styled("span", {
  name: PREFIX,
  slot: "MoonTexture",
})({
  position: "absolute",
  inset: 0,
  borderRadius: "50%",
  backgroundImage: `url(${MOON_TEXTURE_URL})`,
  backgroundSize: "215% 118%",
  backgroundRepeat: "repeat-x",
});

const MoonShade = styled("span", {
  name: PREFIX,
  slot: "MoonShade",
})({
  position: "absolute",
  inset: 0,
  borderRadius: "50%",
  pointerEvents: "none",
});

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function mixRgb(
  c1: readonly [number, number, number],
  c2: readonly [number, number, number],
  t: number,
): string {
  const k = clamp01(t);
  return `rgb(${Math.round(lerp(c1[0], c2[0], k))}, ${Math.round(lerp(c1[1], c2[1], k))}, ${Math.round(lerp(c1[2], c2[2], k))})`;
}

/**
 * Computes the 3D view-space sunlight direction shining from the fixed Sun on the right
 * onto the movable Moon sphere:
 * - progress = 0 (Moon left of Sun): sunlit right face (+X, +Z) with sculpted lunar craters
 * - progress = 0.55 (partial eclipse): dramatic thin right crescent
 * - progress = 1.0 (Total Solar Eclipse): Sun directly behind Moon (0, 0, -1) -> dark earthshine silhouette
 */
function computeMoonSunDirection(
  progress: number,
): readonly [number, number, number] {
  const p = clamp01(progress);
  // Sweep angle from 0.96 rad (front-right) around to PI (directly behind Moon)
  const theta = lerp(0.96, Math.PI, Math.pow(p, 1.12));
  const sx = Math.sin(theta);
  const sy = lerp(0.14, 0.0, p);
  const sz = Math.cos(theta);
  const len = Math.hypot(sx, sy, sz) || 1;
  return [sx / len, sy / len, sz / len];
}

interface MoonSphereProps {
  size: number;
  translateX: number;
  progress: number;
  rotationRad: number;
  pitchRad: number;
  dropShadow: string;
  bgShade: string;
  eclipseVeil: string;
}

function MoonSphere({
  size,
  translateX,
  progress,
  rotationRad,
  pitchRad,
  dropShadow,
  bgShade,
  eclipseVeil,
}: MoonSphereProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const controllerRef = useRef<CelestialWebGLController | null>(null);
  const [useFallback, setUseFallback] = useState(false);
  const [readyVersion, setReadyVersion] = useState(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    let controller: CelestialWebGLController | null = null;
    try {
      controller = createCelestialWebGLRenderer(
        canvas,
        MOON_TEXTURE_URL,
        () => {
          setReadyVersion((v) => v + 1);
        },
        () => {
          setUseFallback(true);
        },
      );
    } catch {
      controller = null;
    }

    if (!controller) {
      setUseFallback(true);
      return undefined;
    }

    controllerRef.current = controller;
    const dpr =
      typeof window !== "undefined"
        ? Math.min(window.devicePixelRatio || 1, 2.5)
        : 1;
    const backingSide = Math.max(64, Math.round(size * 1.18 * dpr));
    controller.resize(backingSide, backingSide);

    return () => {
      controller?.dispose();
      controllerRef.current = null;
    };
  }, [size]);

  useEffect(() => {
    const controller = controllerRef.current;
    if (!controller || useFallback) return;
    controller.render({
      bodyKind: "moon",
      rotationRad,
      timeSec: 0,
      axialTiltRad: 0.12,
      pitchRad,
      sunDirection: computeMoonSunDirection(progress),
      texturesReady: controller.isTexturesLoaded() ? 1 : 0,
    });
  }, [progress, rotationRad, pitchRad, readyVersion, useFallback]);

  const fallbackBgX = (((rotationRad / (Math.PI * 2)) * 100) % 100 + 100) % 100;

  return (
    <MoonKnob
      className={classes.moonKnob}
      style={{
        width: size,
        height: size,
        left: 0,
        transform: `translate3d(${translateX.toFixed(1)}px, -50%, 0)`,
        boxShadow: dropShadow,
      }}
    >
      {useFallback ? (
        <MoonTexture
          className={classes.moonTexture}
          style={{
            backgroundPosition: `${fallbackBgX.toFixed(1)}% 48%`,
            filter: `grayscale(100%) contrast(${(1.08 + progress * 0.15).toFixed(2)}) brightness(${(1.06 - progress * 0.68).toFixed(2)})`,
          }}
        />
      ) : (
        <MoonWebGLCanvas
          ref={canvasRef}
          className={classes.moonCanvas}
          aria-hidden="true"
        />
      )}
      <MoonShade
        className={classes.moonShade}
        style={{
          background: useFallback
            ? `${bgShade}, linear-gradient(${eclipseVeil}, ${eclipseVeil})`
            : `linear-gradient(${eclipseVeil}, ${eclipseVeil})`,
        }}
      />
    </MoonKnob>
  );
}

export interface EclipseThemeToggleProps {
  /** `true` = Total Solar Eclipse (Dark / Space Mode), `false` = Daylight Sun & Moon. */
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Optional continuous progress callback (0 = Day, 1 = Total Eclipse) for live page backdrop sync. */
  onProgressChange?: (progress: number) => void;
  /** Pill height in px; width scales at 2.12:1 (default 52). */
  height?: number;
  /** Pin the toggle fixed at top-right while keeping the starfield canvas in the background. */
  floatingTopRight?: boolean;
  /** Render the full-viewport unified star-vortex canvas (default true). */
  enableViewportEffect?: boolean;
  /** Play subtle procedural Web Audio transition chimes on user toggle (default true). */
  enableSound?: boolean;
  ariaLabel?: string;
  className?: string;
}

function EclipseThemeToggle({
  checked,
  onChange,
  onProgressChange,
  height = 52,
  floatingTopRight = false,
  enableViewportEffect = true,
  enableSound = true,
  ariaLabel = "Toggle solar eclipse space effect",
  className,
}: EclipseThemeToggleProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const [progress, setProgress] = useState(checked ? 1 : 0);
  const [dragSpinRad, setDragSpinRad] = useState(0);
  const [dragPitchRad, setDragPitchRad] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [dragging, setDragging] = useState(false);

  const width = Math.round(height * ASPECT_RATIO);
  const pad = Math.max(4, Math.round(height * 0.1));
  const sunSize = Math.round(height * 0.78);
  const moonSize = Math.round(height * 0.8);
  const sunRightOffset = pad + (moonSize - sunSize) * 0.5;
  const travelPx = Math.max(1, width - pad * 2 - moonSize);

  const vortexCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const vortexRef = useRef<EclipseVortexController | null>(null);
  const sunRef = useRef<HTMLSpanElement | null>(null);
  const trackRef = useRef<HTMLButtonElement | null>(null);

  const initialCheckedRef = useRef(checked);
  const progressRef = useRef(checked ? 1 : 0);
  const targetRef = useRef(checked ? 1 : 0);
  const velocityRef = useRef(0);
  const animRafRef = useRef(0);
  const lastAnimTimeRef = useRef(0);
  const dragRef = useRef({
    active: false,
    movedPx: 0,
    startX: 0,
    startY: 0,
    lastX: 0,
    startProgress: 0,
    spinAccum: 0,
    burstTriggeredInDrag: false,
  });
  const onProgressChangeRef = useRef(onProgressChange);

  useEffect(() => {
    onProgressChangeRef.current = onProgressChange;
  }, [onProgressChange]);

  const measureSunOrigin = useCallback(() => {
    const sunEl = sunRef.current;
    if (!sunEl) {
      return {
        x: typeof window !== "undefined" ? window.innerWidth - 44 : 740,
        y: 44,
        r: sunSize * 0.5,
      };
    }
    const rect = sunEl.getBoundingClientRect();
    return {
      x: rect.left + rect.width * 0.5,
      y: rect.top + rect.height * 0.5,
      r: Math.max(12, rect.width * 0.5),
    };
  }, [sunSize]);

  const fireStarTransition = useCallback(
    (direction: EclipseBurstDirection) => {
      const origin = measureSunOrigin();
      vortexRef.current?.transitionTo(direction, origin.x, origin.y, origin.r);
      if (enableSound && !prefersReducedMotion) {
        playEclipseTransitionSound(direction);
      }
    },
    [measureSunOrigin, enableSound, prefersReducedMotion],
  );

  // Mount full-viewport unified star scatter/pull vortex canvas (scroll-locked: only syncs on resize)
  useEffect(() => {
    if (!enableViewportEffect) return undefined;
    const canvas = vortexCanvasRef.current;
    if (!canvas) return undefined;

    const controller = createEclipseVortexController(
      canvas,
      prefersReducedMotion,
      initialCheckedRef.current,
    );
    if (!controller) return undefined;
    vortexRef.current = controller;

    const syncViewport = () => {
      const dpr =
        typeof window !== "undefined"
          ? Math.min(window.devicePixelRatio || 1, 2)
          : 1;
      const origin = measureSunOrigin();
      controller.setOrigin(origin.x, origin.y, origin.r);
      controller.resize(window.innerWidth, window.innerHeight, dpr);
    };

    syncViewport();
    controller.setProgress(progressRef.current);

    window.addEventListener("resize", syncViewport);
    return () => {
      window.removeEventListener("resize", syncViewport);
      controller.dispose();
      vortexRef.current = null;
    };
  }, [enableViewportEffect, prefersReducedMotion, measureSunOrigin]);

  const commitProgress = useCallback((nextValue: number) => {
    const clamped = clamp01(nextValue);
    progressRef.current = clamped;
    setProgress(clamped);
    vortexRef.current?.setProgress(clamped);
    onProgressChangeRef.current?.(clamped);
  }, []);

  const animateTowardTarget = useCallback(() => {
    if (animRafRef.current !== 0) return;
    lastAnimTimeRef.current = performance.now();

    const step = (now: number) => {
      animRafRef.current = 0;
      if (dragRef.current.active) return;

      const dt = Math.min(
        Math.max((now - lastAnimTimeRef.current) / 1000, 0.001),
        0.05,
      );
      lastAnimTimeRef.current = now;

      if (prefersReducedMotion) {
        velocityRef.current = 0;
        commitProgress(targetRef.current);
        return;
      }

      const stiffness = 135;
      const damping = 19.5;
      const diff = targetRef.current - progressRef.current;
      const accel = diff * stiffness - velocityRef.current * damping;
      velocityRef.current += accel * dt;
      const next = progressRef.current + velocityRef.current * dt;

      if (Math.abs(diff) < 0.002 && Math.abs(velocityRef.current) < 0.005) {
        velocityRef.current = 0;
        commitProgress(targetRef.current);
        return;
      }

      commitProgress(next);
      animRafRef.current = window.requestAnimationFrame(step);
    };

    animRafRef.current = window.requestAnimationFrame(step);
  }, [commitProgress, prefersReducedMotion]);

  // Sync external `checked` prop changes smoothly
  useEffect(() => {
    const nextTarget = checked ? 1 : 0;
    const prevTarget = targetRef.current;
    targetRef.current = nextTarget;

    if (prevTarget !== nextTarget && !dragRef.current.active) {
      fireStarTransition(nextTarget === 1 ? "toDark" : "toLight");
      animateTowardTarget();
    } else if (!dragRef.current.active) {
      commitProgress(nextTarget);
    }
  }, [checked, fireStarTransition, animateTowardTarget, commitProgress]);

  useEffect(() => {
    return () => {
      if (animRafRef.current !== 0) {
        window.cancelAnimationFrame(animRafRef.current);
        animRafRef.current = 0;
      }
    };
  }, []);

  const handlePointerDown = useCallback(
    (event: React.PointerEvent<HTMLButtonElement>) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      trySetPointerCapture(event.currentTarget, event.pointerId);
      if (animRafRef.current !== 0) {
        window.cancelAnimationFrame(animRafRef.current);
        animRafRef.current = 0;
      }
      const startX = Number.isFinite(event.clientX) ? event.clientX : 0;
      const startY = Number.isFinite(event.clientY) ? event.clientY : 0;
      dragRef.current = {
        active: true,
        movedPx: 0,
        startX,
        startY,
        lastX: startX,
        startProgress: progressRef.current,
        spinAccum: dragRef.current.spinAccum,
        burstTriggeredInDrag: false,
      };
      setDragging(true);
      velocityRef.current = 0;
    },
    [],
  );

  const handlePointerMove = useCallback(
    (event: React.PointerEvent<HTMLButtonElement>) => {
      const drag = dragRef.current;
      if (!drag.active) return;

      const currentX = Number.isFinite(event.clientX)
        ? event.clientX
        : drag.startX;
      const currentY = Number.isFinite(event.clientY)
        ? event.clientY
        : drag.startY;
      const dx = currentX - drag.startX;
      const dy = currentY - drag.startY;
      const stepDx = currentX - drag.lastX;
      drag.lastX = currentX;

      drag.movedPx = Math.max(drag.movedPx, Math.hypot(dx, dy));
      const next = clamp01(drag.startProgress + dx / travelPx);

      // Rotate the 3D Moon smoothly as you grab and roll/drag it
      drag.spinAccum += stepDx * 0.028;
      setDragSpinRad(drag.spinAccum);
      setDragPitchRad(Math.max(-0.42, Math.min(0.42, dy * 0.011)));

      // Fire unified star scatter/pull live when dragging across the eclipse threshold
      if (!drag.burstTriggeredInDrag) {
        if (drag.startProgress < 0.5 && next >= 0.72) {
          drag.burstTriggeredInDrag = true;
          fireStarTransition("toDark");
        } else if (drag.startProgress >= 0.5 && next <= 0.28) {
          drag.burstTriggeredInDrag = true;
          fireStarTransition("toLight");
        }
      }

      commitProgress(next);
    },
    [travelPx, fireStarTransition, commitProgress],
  );

  const finishInteraction = useCallback(
    (event: React.PointerEvent<HTMLButtonElement>) => {
      const drag = dragRef.current;
      if (!drag.active) return;
      drag.active = false;
      setDragging(false);
      setDragPitchRad(0);
      tryReleasePointerCapture(event.currentTarget, event.pointerId);

      const wasClick = drag.movedPx < 6;
      const nextChecked = wasClick ? !checked : progressRef.current >= 0.5;
      targetRef.current = nextChecked ? 1 : 0;

      if (nextChecked !== checked) {
        if (!drag.burstTriggeredInDrag) {
          fireStarTransition(nextChecked ? "toDark" : "toLight");
        }
        onChange(nextChecked);
      } else {
        animateTowardTarget();
      }
    },
    [checked, fireStarTransition, onChange, animateTowardTarget],
  );

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLButtonElement>) => {
      if (event.key === " " || event.key === "Enter") {
        event.preventDefault();
        const nextChecked = !checked;
        targetRef.current = nextChecked ? 1 : 0;
        fireStarTransition(nextChecked ? "toDark" : "toLight");
        onChange(nextChecked);
      }
    },
    [checked, fireStarTransition, onChange],
  );

  // Continuous 1:1 visual interpolation from progress (0 = Day, 1 = Total Solar Eclipse)
  const p = progress;
  const partialSunset = Math.sin(p * Math.PI);
  const hoverNudge = hovered && !dragging ? (p < 0.5 ? 2.5 : -2) : 0;
  const moonTranslateX = pad + p * travelPx + hoverNudge;
  const moonRotationRad = 0.52 + p * 2.55 + dragSpinRad;

  // Raised, clearly delineated capsule border & floating elevation in BOTH Light and Dark modes
  const trackBgTop =
    p < 0.5
      ? mixRgb([204, 201, 193], [54, 60, 82], p * 2)
      : mixRgb([54, 60, 82], [20, 25, 38], (p - 0.5) * 2);
  const trackBgBottom =
    p < 0.5
      ? mixRgb([238, 236, 229], [72, 79, 104], p * 2)
      : mixRgb([72, 79, 104], [30, 37, 54], (p - 0.5) * 2);
  const trackBorder =
    p < 0.5
      ? `1.5px solid rgba(255, 255, 255, ${(0.95 - p * 0.4).toFixed(2)})`
      : `1.5px solid rgba(226, 232, 240, ${(0.28 + (p - 0.5) * 0.16).toFixed(2)})`;
  const trackShadow =
    p < 0.5
      ? [
          `inset 0 ${Math.round(height * 0.09)}px ${Math.round(height * 0.2)}px rgba(0, 0, 0, ${(0.21 + p * 0.2).toFixed(2)})`,
          `inset 0 -${Math.round(height * 0.06)}px ${Math.round(height * 0.14)}px rgba(255, 255, 255, ${(0.9 * (1 - p * 1.4)).toFixed(2)})`,
          `0 0 0 1px rgba(87, 83, 78, ${(0.24 * (1 - p * 0.5)).toFixed(2)})`,
          `0 ${Math.round(height * 0.14)}px ${Math.round(height * 0.38)}px rgba(28, 25, 23, 0.18)`,
          `0 2px 6px rgba(28, 25, 23, 0.12)`,
        ].join(", ")
      : [
          `inset 0 ${Math.round(height * 0.1)}px ${Math.round(height * 0.24)}px rgba(0, 0, 0, 0.82)`,
          `inset 0 -1px 3px rgba(226, 232, 240, 0.14)`,
          `0 0 0 1px rgba(148, 163, 184, 0.22)`,
          `0 ${Math.round(height * 0.16)}px ${Math.round(height * 0.44)}px rgba(0, 0, 0, 0.85)`,
          `0 0 18px rgba(148, 163, 184, 0.14)`,
        ].join(", ");

  // Fixed Sun disc: warm ivory-gold in Day -> rich sunset orange in partial eclipse -> pearlescent corona in totality
  const sunCore = mixRgb([255, 254, 246], [255, 198, 102], partialSunset * 0.85);
  const sunMid = mixRgb([255, 243, 192], [238, 118, 42], partialSunset * 0.92);
  const sunEdge = mixRgb([247, 208, 118], [198, 66, 18], partialSunset * 0.95);
  const dayBloomAlpha = clamp01(1 - p * 1.15);
  const sunsetBloomAlpha = partialSunset * 0.85;
  const sunShadow = [
    `0 0 ${Math.round(height * 0.34)}px ${Math.round(height * 0.08)}px rgba(255, 224, 134, ${(dayBloomAlpha * 0.78).toFixed(3)})`,
    `0 0 ${Math.round(height * 0.78)}px ${Math.round(height * 0.2)}px rgba(255, 206, 104, ${(dayBloomAlpha * 0.34).toFixed(3)})`,
    `0 0 ${Math.round(height * 0.42)}px ${Math.round(height * 0.08)}px rgba(255, 128, 44, ${(sunsetBloomAlpha * 0.65).toFixed(3)})`,
  ].join(", ");

  // Pearlescent Solar Corona ring around totality
  const coronaAlpha = clamp01((p - 0.62) / 0.38);
  const coronaShadow = [
    `0 0 ${Math.round(height * 0.15)}px ${Math.round(height * 0.04)}px rgba(255, 250, 236, ${(coronaAlpha * 0.94).toFixed(3)})`,
    `0 0 ${Math.round(height * 0.42)}px ${Math.round(height * 0.09)}px rgba(255, 236, 196, ${(coronaAlpha * 0.42).toFixed(3)})`,
    `0 0 ${Math.round(height * 0.82)}px ${Math.round(height * 0.18)}px rgba(196, 214, 255, ${(coronaAlpha * 0.16).toFixed(3)})`,
  ].join(", ");

  const moonBgShade = `radial-gradient(circle at ${(78 - p * 26).toFixed(1)}% 48%, rgba(255, 251, 236, ${(0.56 * (1 - p)).toFixed(3)}) 0%, rgba(210, 212, 218, ${(0.12 * (1 - p)).toFixed(3)}) 44%, rgba(22, 25, 34, ${(0.42 + p * 0.5).toFixed(3)}) 100%)`;
  const moonEclipseVeil = `rgba(9, 11, 18, ${(Math.max(0, p - 0.45) * 0.55).toFixed(3)})`;
  const moonDropShadow =
    p < 0.7
      ? `-${Math.round(height * 0.06)}px ${Math.round(height * 0.07)}px ${Math.round(height * 0.18)}px rgba(0, 0, 0, ${(0.3 * (1 - p)).toFixed(3)}), inset -${Math.round(height * 0.03)}px 0 ${Math.round(height * 0.07)}px rgba(255, 245, 212, ${(0.32 * (1 - p)).toFixed(3)})`
      : `inset 0 0 ${Math.round(height * 0.12)}px rgba(255, 244, 218, ${(coronaAlpha * 0.28).toFixed(3)})`;

  return (
    <>
      {enableViewportEffect && (
        <VortexCanvas
          ref={vortexCanvasRef}
          className={classes.vortexCanvas}
          aria-hidden="true"
        />
      )}

      <Root
        $floatingTopRight={floatingTopRight}
        className={className ? `${classes.root} ${className}` : classes.root}
      >
        <TrackButton
          ref={trackRef}
          type="button"
          role="switch"
          aria-checked={checked}
          aria-label={ariaLabel}
          className={classes.track}
          $width={width}
          $height={height}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishInteraction}
          onPointerCancel={finishInteraction}
          onKeyDown={handleKeyDown}
          onMouseEnter={() => {
            setHovered(true);
          }}
          onMouseLeave={() => {
            setHovered(false);
          }}
        >
          <AmbientGlow
            className={classes.ambientGlow}
            style={{
              width: height * 2.0,
              height: height * 2.0,
              right: sunRightOffset - height * 0.62,
              top: "50%",
              transform: "translateY(-50%)",
              background:
                "radial-gradient(circle, rgba(255, 224, 134, 0.34) 0%, rgba(255, 214, 118, 0.12) 44%, rgba(255, 214, 118, 0) 72%)",
              opacity: dayBloomAlpha,
            }}
          />

          <TrackGroove
            style={{
              background: `linear-gradient(180deg, ${trackBgTop} 0%, ${trackBgBottom} 100%)`,
              border: trackBorder,
              boxShadow: trackShadow,
            }}
          />

          <SunDisc
            ref={sunRef}
            className={classes.sunDisc}
            style={{
              width: sunSize,
              height: sunSize,
              right: sunRightOffset,
              transform: "translateY(-50%)",
              background: `radial-gradient(circle at 46% 46%, ${sunCore} 0%, ${sunMid} 56%, ${sunEdge} 100%)`,
              boxShadow: sunShadow,
            }}
          />

          <CoronaRing
            className={classes.coronaRing}
            style={{
              width: moonSize,
              height: moonSize,
              right: pad,
              transform: "translateY(-50%)",
              boxShadow: coronaShadow,
              opacity: coronaAlpha,
            }}
          />

          <MoonSphere
            size={moonSize}
            translateX={moonTranslateX}
            progress={p}
            rotationRad={moonRotationRad}
            pitchRad={dragPitchRad}
            dropShadow={moonDropShadow}
            bgShade={moonBgShade}
            eclipseVeil={moonEclipseVeil}
          />
        </TrackButton>
      </Root>
    </>
  );
}

export default EclipseThemeToggle;
