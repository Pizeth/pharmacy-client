"use client";

import { styled } from "@mui/material/styles";
import { useCallback, useEffect, useRef, useState } from "react";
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
const MOON_TEXTURE_URL = "/static/textures/moon_4k.webp";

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
  zIndex: 8,
});

const Root = styled("div", {
  name: PREFIX,
  slot: "Root",
})({
  position: "relative",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  zIndex: 20,
});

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
  cursor: "pointer",
  touchAction: "none",
  userSelect: "none",
  outline: "none",
  overflow: "visible",
  background: "transparent",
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

const MoonTexture = styled("span", {
  name: PREFIX,
  slot: "MoonTexture",
})({
  position: "absolute",
  inset: 0,
  borderRadius: "50%",
  backgroundImage: `url(${MOON_TEXTURE_URL})`,
  backgroundSize: "215% 118%",
  backgroundPosition: "36% 48%",
  backgroundRepeat: "no-repeat",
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

interface MoonSphereProps {
  size: number;
  translateX: number;
  progress: number;
  dropShadow: string;
  bgShade: string;
  eclipseVeil: string;
}

function MoonSphere({
  size,
  translateX,
  progress,
  dropShadow,
  bgShade,
  eclipseVeil,
}: MoonSphereProps) {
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
      <MoonTexture
        className={classes.moonTexture}
        style={{
          filter: `grayscale(100%) contrast(${(1.08 + progress * 0.15).toFixed(2)}) brightness(${(1.06 - progress * 0.68).toFixed(2)})`,
        }}
      />
      <MoonShade
        className={classes.moonShade}
        style={{
          background: `${bgShade}, linear-gradient(${eclipseVeil}, ${eclipseVeil})`,
        }}
      />
    </MoonKnob>
  );
}

export interface EclipseThemeToggleProps {
  /** `true` = Total Solar Eclipse (Dark / Space Effect ON), `false` = Daylight Sun & Moon. */
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Optional continuous progress callback (0 = Day, 1 = Total Eclipse) for live page backdrop sync. */
  onProgressChange?: (progress: number) => void;
  /** Pill height in px; width scales at 2.12:1 (default 76). */
  height?: number;
  /** Render the full-viewport swirling spark vortex & twinkling starfield canvas (default true). */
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
  height = 76,
  enableViewportEffect = true,
  enableSound = true,
  ariaLabel = "Toggle solar eclipse space effect",
  className,
}: EclipseThemeToggleProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const [progress, setProgress] = useState(checked ? 1 : 0);
  const [hovered, setHovered] = useState(false);
  const [dragging, setDragging] = useState(false);

  const width = Math.round(height * ASPECT_RATIO);
  const pad = Math.round(height * 0.1);
  const sunSize = Math.round(height * 0.78);
  const moonSize = Math.round(height * 0.8);
  const sunRightOffset = pad + (moonSize - sunSize) * 0.5;
  const travelPx = Math.max(1, width - pad * 2 - moonSize);

  const vortexCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const vortexRef = useRef<EclipseVortexController | null>(null);
  const sunRef = useRef<HTMLSpanElement | null>(null);
  const trackRef = useRef<HTMLButtonElement | null>(null);

  const progressRef = useRef(checked ? 1 : 0);
  const targetRef = useRef(checked ? 1 : 0);
  const velocityRef = useRef(0);
  const animRafRef = useRef(0);
  const lastAnimTimeRef = useRef(0);
  const dragRef = useRef({
    active: false,
    movedPx: 0,
    startX: 0,
    startProgress: 0,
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
        x: typeof window !== "undefined" ? window.innerWidth * 0.5 : 400,
        y: typeof window !== "undefined" ? window.innerHeight * 0.35 : 240,
        r: sunSize * 0.5,
      };
    }
    const rect = sunEl.getBoundingClientRect();
    return {
      x: rect.left + rect.width * 0.5,
      y: rect.top + rect.height * 0.5,
      r: Math.max(14, rect.width * 0.5),
    };
  }, [sunSize]);

  const fireBurst = useCallback(
    (direction: EclipseBurstDirection) => {
      const origin = measureSunOrigin();
      vortexRef.current?.triggerBurst(direction, origin.x, origin.y, origin.r);
      if (enableSound && !prefersReducedMotion) {
        playEclipseTransitionSound(direction);
      }
    },
    [measureSunOrigin, enableSound, prefersReducedMotion],
  );

  // Mount full-viewport vortex & twinkling starfield canvas
  useEffect(() => {
    if (!enableViewportEffect) return undefined;
    const canvas = vortexCanvasRef.current;
    if (!canvas) return undefined;

    const controller = createEclipseVortexController(
      canvas,
      prefersReducedMotion,
    );
    if (!controller) return undefined;
    vortexRef.current = controller;

    const syncViewport = () => {
      const dpr =
        typeof window !== "undefined"
          ? Math.min(window.devicePixelRatio || 1, 2)
          : 1;
      controller.resize(window.innerWidth, window.innerHeight, dpr);
      const origin = measureSunOrigin();
      controller.setOrigin(origin.x, origin.y, origin.r);
    };

    syncViewport();
    controller.setProgress(progressRef.current);

    window.addEventListener("resize", syncViewport);
    window.addEventListener("scroll", syncViewport, { passive: true });
    return () => {
      window.removeEventListener("resize", syncViewport);
      window.removeEventListener("scroll", syncViewport);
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

      const dt = Math.min(Math.max((now - lastAnimTimeRef.current) / 1000, 0.001), 0.05);
      lastAnimTimeRef.current = now;

      if (prefersReducedMotion) {
        velocityRef.current = 0;
        commitProgress(targetRef.current);
        return;
      }

      // Critically-damped smooth spring matching Framer's tactile eclipse glide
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
      fireBurst(nextTarget === 1 ? "toDark" : "toLight");
      animateTowardTarget();
    } else if (!dragRef.current.active) {
      commitProgress(nextTarget);
    }
  }, [checked, fireBurst, animateTowardTarget, commitProgress]);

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
      dragRef.current = {
        active: true,
        movedPx: 0,
        startX,
        startProgress: progressRef.current,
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
      const dx = currentX - drag.startX;
      drag.movedPx = Math.max(drag.movedPx, Math.abs(dx));
      const next = clamp01(drag.startProgress + dx / travelPx);

      // Fire burst live when dragging across the eclipse threshold
      if (!drag.burstTriggeredInDrag) {
        if (drag.startProgress < 0.5 && next >= 0.78) {
          drag.burstTriggeredInDrag = true;
          fireBurst("toDark");
        } else if (drag.startProgress >= 0.5 && next <= 0.22) {
          drag.burstTriggeredInDrag = true;
          fireBurst("toLight");
        }
      }

      commitProgress(next);
    },
    [travelPx, fireBurst, commitProgress],
  );

  const finishInteraction = useCallback(
    (event: React.PointerEvent<HTMLButtonElement>) => {
      const drag = dragRef.current;
      if (!drag.active) return;
      drag.active = false;
      setDragging(false);
      tryReleasePointerCapture(event.currentTarget, event.pointerId);

      const wasClick = drag.movedPx < 6;
      const nextChecked = wasClick ? !checked : progressRef.current >= 0.5;
      targetRef.current = nextChecked ? 1 : 0;

      if (nextChecked !== checked) {
        if (!drag.burstTriggeredInDrag) {
          fireBurst(nextChecked ? "toDark" : "toLight");
        }
        onChange(nextChecked);
      } else {
        animateTowardTarget();
      }
    },
    [checked, fireBurst, onChange, animateTowardTarget],
  );

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLButtonElement>) => {
      if (event.key === " " || event.key === "Enter") {
        event.preventDefault();
        const nextChecked = !checked;
        targetRef.current = nextChecked ? 1 : 0;
        fireBurst(nextChecked ? "toDark" : "toLight");
        onChange(nextChecked);
      }
    },
    [checked, fireBurst, onChange],
  );

  // Continuous 1:1 visual interpolation from progress (0 = Day, 1 = Total Solar Eclipse)
  const p = progress;
  const partialSunset = Math.sin(p * Math.PI); // peaks at 0.5 during partial eclipse (warm sunset orange!)
  const hoverNudge = hovered && !dragging ? (p < 0.5 ? 3 : -2) : 0;
  const moonTranslateX = pad + p * travelPx + hoverNudge;

  // Sculpted track groove colors & recessed neumorphic shadows
  const trackBgTop =
    p < 0.5
      ? mixRgb([214, 212, 206], [56, 62, 82], p * 2)
      : mixRgb([56, 62, 82], [11, 13, 20], (p - 0.5) * 2);
  const trackBgBottom =
    p < 0.5
      ? mixRgb([246, 245, 240], [72, 79, 102], p * 2)
      : mixRgb([72, 79, 102], [18, 21, 30], (p - 0.5) * 2);
  const trackShadow =
    p < 0.55
      ? `inset 0 ${Math.round(height * 0.08)}px ${Math.round(height * 0.18)}px rgba(0, 0, 0, ${(0.17 + p * 0.25).toFixed(2)}), inset 0 -${Math.round(height * 0.05)}px ${Math.round(height * 0.13)}px rgba(255, 255, 255, ${(0.88 * (1 - p * 1.4)).toFixed(2)}), 0 2px 6px rgba(255, 255, 255, ${(0.75 * (1 - p * 1.4)).toFixed(2)})`
      : `inset 0 ${Math.round(height * 0.08)}px ${Math.round(height * 0.2)}px rgba(0, 0, 0, 0.85), 0 0 0 1px rgba(255, 255, 255, ${(0.06 + (p - 0.55) * 0.08).toFixed(3)})`;

  // Fixed Sun disc: bright creamy-gold in Day -> rich sunset orange in partial eclipse -> pearlescent corona in totality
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

  // Pearlescent Solar Corona ring around totality (00:04 - 00:08)
  const coronaAlpha = clamp01((p - 0.62) / 0.38);
  const coronaShadow = [
    `0 0 ${Math.round(height * 0.14)}px ${Math.round(height * 0.03)}px rgba(255, 250, 236, ${(coronaAlpha * 0.94).toFixed(3)})`,
    `0 0 ${Math.round(height * 0.42)}px ${Math.round(height * 0.09)}px rgba(255, 236, 196, ${(coronaAlpha * 0.42).toFixed(3)})`,
    `0 0 ${Math.round(height * 0.82)}px ${Math.round(height * 0.18)}px rgba(196, 214, 255, ${(coronaAlpha * 0.16).toFixed(3)})`,
  ].join(", ");

  // Moon 3D spherical lighting: sunlit right limb in Day -> deep eclipsed obsidian silhouette with faint earthshine at totality
  const moonBgShade = `radial-gradient(circle at ${(78 - p * 26).toFixed(1)}% 48%, rgba(255, 251, 236, ${(0.56 * (1 - p)).toFixed(3)}) 0%, rgba(210, 212, 218, ${(0.12 * (1 - p)).toFixed(3)}) 44%, rgba(22, 25, 34, ${(0.42 + p * 0.5).toFixed(3)}) 100%)`;
  const moonEclipseVeil = `rgba(11, 13, 20, ${(p * 0.82).toFixed(3)})`;
  const moonDropShadow =
    p < 0.7
      ? `-${Math.round(height * 0.06)}px ${Math.round(height * 0.07)}px ${Math.round(height * 0.18)}px rgba(0, 0, 0, ${(0.28 * (1 - p)).toFixed(3)}), inset -${Math.round(height * 0.04)}px 0 ${Math.round(height * 0.09)}px rgba(255, 245, 212, ${(0.45 * (1 - p)).toFixed(3)})`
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

      <Root className={className ? `${classes.root} ${className}` : classes.root}>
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
              width: height * 2.1,
              height: height * 2.1,
              right: sunRightOffset - height * 0.66,
              top: "50%",
              transform: "translateY(-50%)",
              background:
                "radial-gradient(circle, rgba(255, 224, 134, 0.36) 0%, rgba(255, 214, 118, 0.14) 44%, rgba(255, 214, 118, 0) 72%)",
              opacity: dayBloomAlpha,
            }}
          />

          <TrackGroove
            style={{
              background: `linear-gradient(180deg, ${trackBgTop} 0%, ${trackBgBottom} 100%)`,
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
