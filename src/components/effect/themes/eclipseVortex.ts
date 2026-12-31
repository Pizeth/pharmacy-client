export type EclipseBurstDirection = "toDark" | "toLight";

interface UnifiedStarParticle {
  // Polar coordinates relative to the toggle's fixed Sun center
  radius: number;
  angle: number;
  startRadius: number;
  startAngle: number;
  targetRadius: number;
  targetAngle: number;
  swirlArc: number;
  prevX: number;
  prevY: number;
  progress: number;
  duration: number;
  delay: number;
  elapsed: number;
  size: number;
  baseAlpha: number;
  twinklePhase: number;
  twinkleSpeed: number;
  colorSeed: number;
  settledTint: string;
}

export interface EclipseVortexController {
  transitionTo: (
    direction: EclipseBurstDirection,
    originX: number,
    originY: number,
    sunRadiusPx: number,
  ) => void;
  setProgress: (progress: number) => void;
  setOrigin: (originX: number, originY: number, sunRadiusPx: number) => void;
  resize: (width: number, height: number, dpr: number) => void;
  dispose: () => void;
}

function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpChannel(a: number, b: number, t: number): number {
  return Math.round(a + (b - a) * t);
}

function pickSettledStarTint(seed: number): string {
  if (seed < 0.22) return "186, 214, 255";
  if (seed < 0.38) return "255, 241, 214";
  if (seed < 0.52) return "224, 204, 255";
  return "240, 245, 255";
}

/**
 * Interpolates unified star-vortex trail color across each particle's flight progress `u`:
 * - toDark (scatter out from Sun -> settle across screen as stars):
 *   gold-white solar sparks -> magenta-rose -> violet-indigo streaks -> crisp starlight
 * - toLight (stars pulled inward from across screen -> plunge into Sun):
 *   starlight lavender -> blazing tangerine-vermilion-orange solar streaks
 */
function sampleFlightRgb(
  direction: EclipseBurstDirection,
  u: number,
  colorSeed: number,
  settledTint: string,
): string {
  const t = Math.max(0, Math.min(1, u));
  if (direction === "toDark") {
    if (t < 0.32) {
      const k = t / 0.32;
      const r = lerpChannel(255, 246, k);
      const g = lerpChannel(232 - colorSeed * 30, 146, k);
      const b = lerpChannel(145 - colorSeed * 35, 178 + colorSeed * 25, k);
      return `${r}, ${g}, ${b}`;
    }
    if (t < 0.72) {
      const k = (t - 0.32) / 0.4;
      const r = lerpChannel(246, 142 + colorSeed * 56, k);
      const g = lerpChannel(146, 138 + colorSeed * 54, k);
      const b = lerpChannel(188, 255, k);
      return `${r}, ${g}, ${b}`;
    }
    return settledTint;
  }

  // toLight: stars wake up in cool lavender-white then ignite into vivid coral-orange as they plunge into the Sun
  if (t < 0.2) {
    const k = t / 0.2;
    const r = lerpChannel(225, 255, k);
    const g = lerpChannel(215, 132 + colorSeed * 34, k);
    const b = lerpChannel(250, 56, k);
    return `${r}, ${g}, ${b}`;
  }
  const k = (t - 0.2) / 0.8;
  const r = lerpChannel(255, 250, k);
  const g = lerpChannel(132 + colorSeed * 34, 72 + colorSeed * 36, k);
  const b = lerpChannel(56, 22, k);
  return `${r}, ${g}, ${b}`;
}

/**
 * Interpolates the 404/page backdrop RGB color continuously across eclipse progress (0..1):
 * 0.0 -> warm alabaster daylight (#edece7)
 * 0.48 -> twilight slate-blue (#3f465e)
 * 1.0 -> deep cosmic space black (#06070c)
 */
export function interpolateEclipseBackdropColor(progress: number): string {
  const p = Math.max(0, Math.min(1, progress));
  if (p < 0.48) {
    const k = p / 0.48;
    const smooth = k * k * (3 - 2 * k);
    const r = lerpChannel(237, 63, smooth);
    const g = lerpChannel(236, 70, smooth);
    const b = lerpChannel(231, 94, smooth);
    return `rgb(${r}, ${g}, ${b})`;
  }
  const k = (p - 0.48) / 0.52;
  const smooth = k * k * (3 - 2 * k);
  const r = lerpChannel(63, 6, smooth);
  const g = lerpChannel(70, 7, smooth);
  const b = lerpChannel(94, 12, smooth);
  return `rgb(${r}, ${g}, ${b})`;
}

/**
 * Plays a subtle procedural Web Audio whoosh + crystalline chime on eclipse / dawn.
 */
export function playEclipseTransitionSound(direction: EclipseBurstDirection): void {
  if (typeof window === "undefined") return;
  const AudioCtor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtor) return;

  try {
    const ctx = new AudioCtor();
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    if (direction === "toDark") {
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(165, now + 0.36);
      osc.frequency.exponentialRampToValueAtTime(528, now + 0.72);
    } else {
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(440, now + 0.45);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.032, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.88);
    osc.onended = () => {
      void ctx.close();
    };
  } catch {
    // Ignore autoplay policy or unsupported Web Audio environments
  }
}

/**
 * Unified full-viewport 2D canvas controller where the EXACT SAME star particles:
 * - Separate & spiral outward from the Sun on Light -> Dark, then decelerate and settle
 *   into freshly scattered twinkling stars across the entire viewport;
 * - Wake up from their settled screen positions on Dark -> Light and spiral inward in
 *   fiery orange trails back into the Sun core!
 */
export function createEclipseVortexController(
  canvas: HTMLCanvasElement,
  prefersReducedMotion: boolean,
  initialDark: boolean,
): EclipseVortexController | null {
  let ctx: CanvasRenderingContext2D | null = null;
  try {
    ctx = canvas.getContext("2d");
  } catch {
    return null;
  }
  if (!ctx) return null;

  const STAR_COUNT = 340;
  let width = 800;
  let height = 600;
  let dpr = 1;
  let originX = 400;
  let originY = 260;
  let sunRadiusPx = 30;
  let mode: EclipseBurstDirection = initialDark ? "toDark" : "toLight";
  let isTransitioning = false;
  let eclipseProgress = initialDark ? 1 : 0;
  let rafId = 0;
  let lastNow = performance.now();
  let timeSec = 0;
  let seedCounter = 20261231;
  let disposed = false;

  const pickScatteredScreenPolar = (rand: () => number) => {
    // Scatter uniformly across the full viewport with slight margin
    const tx = (0.02 + rand() * 0.96) * width;
    const ty = (0.02 + rand() * 0.96) * height;
    const dx = tx - originX;
    const dy = ty - originY;
    const r = Math.max(sunRadiusPx * 1.45, Math.hypot(dx, dy));
    const a = Math.atan2(dy, dx);
    return { r, a };
  };

  const buildInitialParticles = (): UnifiedStarParticle[] => {
    const rand = createSeededRng(seedCounter);
    const list: UnifiedStarParticle[] = [];
    for (let i = 0; i < STAR_COUNT; i += 1) {
      const scattered = pickScatteredScreenPolar(rand);
      const r = initialDark ? scattered.r : sunRadiusPx * 0.55;
      const a = scattered.a;
      const x = originX + Math.cos(a) * r;
      const y = originY + Math.sin(a) * r;
      const colorSeed = rand();
      list.push({
        radius: r,
        angle: a,
        startRadius: r,
        startAngle: a,
        targetRadius: r,
        targetAngle: a,
        swirlArc: 0,
        prevX: x,
        prevY: y,
        progress: 1,
        duration: 1.4,
        delay: 0,
        elapsed: 1.4,
        size: 0.72 + Math.pow(rand(), 2.6) * 2.05,
        baseAlpha: 0.28 + rand() * 0.68,
        twinklePhase: rand() * Math.PI * 2,
        twinkleSpeed: 0.9 + rand() * 1.7,
        colorSeed,
        settledTint: pickSettledStarTint(colorSeed),
      });
    }
    return list;
  };

  const particles: UnifiedStarParticle[] = buildInitialParticles();

  const renderFrame = (now: number) => {
    rafId = 0;
    if (disposed || !ctx) return;

    const dt = Math.min(Math.max((now - lastNow) / 1000, 0), 0.05);
    lastNow = now;
    timeSec += dt;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    let anyInFlight = false;
    ctx.lineCap = "round";

    for (const p of particles) {
      if (p.progress < 1) {
        anyInFlight = true;
        p.elapsed += dt;
        const activeTime = Math.max(0, p.elapsed - p.delay);
        const u = Math.min(1, activeTime / Math.max(0.05, p.duration));
        p.progress = u;

        if (mode === "toDark") {
          // Fast launch from Sun rim, sweeping spiral deceleration into settled star position
          const radEase = 1 - Math.pow(1 - u, 3.1);
          const swirlRemain = Math.pow(1 - u, 2.35);
          p.radius = lerp(p.startRadius, p.targetRadius, radEase);
          p.angle = p.targetAngle + p.swirlArc * swirlRemain;
        } else {
          // Stars awaken from scattered positions and spiral inward faster into the Sun core
          const radEase = Math.pow(u, 2.15);
          const swirlProgress = Math.pow(u, 1.75);
          p.radius = lerp(p.startRadius, p.targetRadius, radEase);
          p.angle = p.startAngle + p.swirlArc * swirlProgress;
        }
      }

      // Skip particles fully tucked inside the Sun in Light mode
      if (mode === "toLight" && p.progress >= 1) {
        continue;
      }

      const x = originX + Math.cos(p.angle) * p.radius;
      const y = originY + Math.sin(p.angle) * p.radius;

      // Compute velocity-based streak length (long curved streaks in flight, 0 when settled!)
      const vx = x - p.prevX;
      const vy = y - p.prevY;
      const speedPx = Math.hypot(vx, vy);

      if (p.progress < 1 && speedPx > 1.2) {
        const u = p.progress;
        const fadeIn = Math.min(1, u / 0.08);
        const fadeOut =
          mode === "toLight"
            ? Math.max(0, 1 - Math.pow(Math.max(0, (u - 0.72) / 0.28), 1.4))
            : 1;
        const streakAlpha = Math.max(
          0,
          Math.min(0.95, fadeIn * fadeOut * (0.62 + p.baseAlpha * 0.36)),
        );
        const rgb = sampleFlightRgb(mode, u, p.colorSeed, p.settledTint);
        const trailFactor = mode === "toDark" ? 2.45 : 2.35;
        const tailX = x - vx * trailFactor;
        const tailY = y - vy * trailFactor;

        ctx.strokeStyle = `rgba(${rgb}, ${streakAlpha.toFixed(3)})`;
        ctx.lineWidth = Math.max(0.9, p.size * (mode === "toDark" ? 1.05 - u * 0.25 : 1.0 + u * 0.2));
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.lineTo(x, y);
        ctx.stroke();
      } else if (mode === "toDark" || eclipseProgress > 0.25) {
        // Settled star twinkling calmly at its scattered viewport position
        const twinkle = prefersReducedMotion
          ? 0.88
          : 0.66 + 0.34 * Math.sin(timeSec * p.twinkleSpeed + p.twinklePhase);
        const starVisibility =
          mode === "toDark" ? 1 : Math.max(0, Math.min(1, eclipseProgress));
        const alpha = p.baseAlpha * twinkle * starVisibility;
        if (alpha > 0.015) {
          ctx.fillStyle = `rgba(${p.settledTint}, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(x, y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      p.prevX = x;
      p.prevY = y;
    }

    isTransitioning = anyInFlight;

    const shouldKeepRunning =
      isTransitioning ||
      (!prefersReducedMotion && (mode === "toDark" || eclipseProgress > 0.25));
    if (shouldKeepRunning) {
      rafId = window.requestAnimationFrame(renderFrame);
    }
  };

  const scheduleFrame = () => {
    if (disposed || rafId !== 0) return;
    lastNow = performance.now();
    rafId = window.requestAnimationFrame(renderFrame);
  };

  const transitionTo = (
    direction: EclipseBurstDirection,
    nextOriginX: number,
    nextOriginY: number,
    nextSunRadiusPx: number,
  ) => {
    originX = nextOriginX;
    originY = nextOriginY;
    sunRadiusPx = Math.max(16, nextSunRadiusPx);
    mode = direction;
    seedCounter += 7919;
    const rand = createSeededRng(seedCounter);

    if (direction === "toDark") {
      // Scatter fresh stars outward from the Sun's rim in a dramatic spiral vortex
      for (const p of particles) {
        const scattered = pickScatteredScreenPolar(rand);
        const startR =
          p.progress < 1 && p.radius > sunRadiusPx * 1.1
            ? p.radius
            : sunRadiusPx * (0.86 + rand() * 0.42);
        const swirlArc = 2.0 + rand() * 1.55; // sweeping spiral arm curve
        const startA =
          p.progress < 1 && p.radius > sunRadiusPx * 1.1
            ? p.angle
            : scattered.a + swirlArc;

        p.startRadius = startR;
        p.startAngle = startA;
        p.targetRadius = scattered.r;
        p.targetAngle = scattered.a;
        p.swirlArc = startA - scattered.a;
        p.radius = startR;
        p.angle = startA;
        p.prevX = originX + Math.cos(startA) * startR;
        p.prevY = originY + Math.sin(startA) * startR;
        p.elapsed = 0;
        p.delay = prefersReducedMotion ? 0 : rand() * 0.22;
        p.duration = prefersReducedMotion ? 0.01 : 1.25 + rand() * 0.72;
        p.progress = prefersReducedMotion ? 1 : 0;
        if (prefersReducedMotion) {
          p.radius = scattered.r;
          p.angle = scattered.a;
          p.prevX = originX + Math.cos(scattered.a) * scattered.r;
          p.prevY = originY + Math.sin(scattered.a) * scattered.r;
        }
      }
    } else {
      // Pull EVERY settled star inward from its current scattered screen spot back INTO the Sun!
      for (const p of particles) {
        const currentX = originX + Math.cos(p.angle) * p.radius;
        const currentY = originY + Math.sin(p.angle) * p.radius;
        p.startRadius = p.radius;
        p.startAngle = p.angle;
        p.targetRadius = sunRadiusPx * (0.35 + rand() * 0.35);
        p.swirlArc = -(1.75 + rand() * 1.45);
        p.targetAngle = p.startAngle + p.swirlArc;
        p.prevX = currentX;
        p.prevY = currentY;
        p.elapsed = 0;
        p.delay = prefersReducedMotion ? 0 : rand() * 0.16;
        p.duration = prefersReducedMotion ? 0.01 : 0.78 + rand() * 0.45;
        p.progress = prefersReducedMotion ? 1 : 0;
        if (prefersReducedMotion) {
          p.radius = p.targetRadius;
          p.angle = p.targetAngle;
        }
      }
    }

    isTransitioning = !prefersReducedMotion;
    scheduleFrame();
  };

  const setProgress = (progress: number) => {
    eclipseProgress = Math.max(0, Math.min(1, progress));
    scheduleFrame();
  };

  const setOrigin = (
    nextOriginX: number,
    nextOriginY: number,
    nextSunRadiusPx: number,
  ) => {
    originX = nextOriginX;
    originY = nextOriginY;
    sunRadiusPx = Math.max(16, nextSunRadiusPx);
  };

  const resize = (nextWidth: number, nextHeight: number, nextDpr: number) => {
    if (disposed) return;
    const prevWidth = width;
    const prevHeight = height;
    width = Math.max(1, nextWidth);
    height = Math.max(1, nextHeight);
    dpr = Math.max(1, Math.min(nextDpr, 2));

    const backingW = Math.round(width * dpr);
    const backingH = Math.round(height * dpr);
    if (canvas.width !== backingW || canvas.height !== backingH) {
      canvas.width = backingW;
      canvas.height = backingH;
    }

    // Re-distribute settled stars cleanly on initial viewport sizing
    if (
      (Math.abs(prevWidth - width) > 20 || Math.abs(prevHeight - height) > 20) &&
      !isTransitioning &&
      mode === "toDark"
    ) {
      const rand = createSeededRng(seedCounter);
      for (const p of particles) {
        const scattered = pickScatteredScreenPolar(rand);
        p.radius = scattered.r;
        p.angle = scattered.a;
        p.targetRadius = scattered.r;
        p.targetAngle = scattered.a;
        p.prevX = originX + Math.cos(p.angle) * p.radius;
        p.prevY = originY + Math.sin(p.angle) * p.radius;
      }
    }
    scheduleFrame();
  };

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    if (rafId !== 0) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    particles.length = 0;
  };

  return {
    transitionTo,
    setProgress,
    setOrigin,
    resize,
    dispose,
  };
}
