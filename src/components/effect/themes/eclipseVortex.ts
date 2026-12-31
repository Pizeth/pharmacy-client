export type EclipseBurstDirection = "toDark" | "toLight";

interface UnifiedStarParticle {
  // Viewport-locked settled star destination (normalized 0..1 so stars never drift on scroll)
  homeNx: number;
  homeNy: number;
  // Cached polar path relative to the fixed top-right Sun center
  sunStartRadius: number;
  homeRadius: number;
  homeAngle: number;
  swirlArc: number;
  // Parametric curve position t in [0, 1]: 0 = tucked inside Sun, 1 = settled star on screen
  t: number;
  prevX: number;
  prevY: number;
  duration: number;
  delay: number;
  delayTimer: number;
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
 * Evaluates a particle's exact 2D screen position along its canonical spiral curve
 * parameterized by `t` in [0, 1]:
 * - `t = 0`: tucked inside the Sun core
 * - `t = 1`: settled star at `(homeNx * width, homeNy * height)`
 * Running `t` from 0 -> 1 scatters stars outward; running `t` from 1 -> 0 is the
 * exact mathematical inverse, pulling every star back along its spiral arm into the toggle.
 */
function evaluateSpiralPoint(
  p: UnifiedStarParticle,
  t: number,
  originX: number,
  originY: number,
): { x: number; y: number } {
  const clamped = Math.max(0, Math.min(1, t));
  const radEase = 1 - Math.pow(1 - clamped, 3.1);
  const swirlRemain = Math.pow(1 - clamped, 2.35);
  const r = lerp(p.sunStartRadius, p.homeRadius, radEase);
  const a = p.homeAngle + p.swirlArc * swirlRemain;
  return {
    x: originX + Math.cos(a) * r,
    y: originY + Math.sin(a) * r,
  };
}

/**
 * Samples streak RGB color along the canonical parameter `t` in [0, 1]:
 * - toDark (`t`: 0 -> 1): solar gold -> rose magenta -> violet-indigo -> settled starlight
 * - toLight (`t`: 1 -> 0): settled starlight -> fiery tangerine-vermilion-orange plunging into Sun
 */
function sampleFlightRgb(
  direction: EclipseBurstDirection,
  t: number,
  colorSeed: number,
  settledTint: string,
): string {
  const clamped = Math.max(0, Math.min(1, t));
  if (direction === "toDark") {
    if (clamped < 0.34) {
      const k = clamped / 0.34;
      const r = lerpChannel(255, 246, k);
      const g = lerpChannel(232 - colorSeed * 30, 146, k);
      const b = lerpChannel(145 - colorSeed * 35, 178 + colorSeed * 25, k);
      return `${r}, ${g}, ${b}`;
    }
    if (clamped < 0.74) {
      const k = (clamped - 0.34) / 0.4;
      const r = lerpChannel(246, 142 + colorSeed * 56, k);
      const g = lerpChannel(146, 138 + colorSeed * 54, k);
      const b = lerpChannel(188, 255, k);
      return `${r}, ${g}, ${b}`;
    }
    return settledTint;
  }

  // Inverse return (`t` decreasing 1 -> 0): lavender-white starlight igniting into fiery solar orange near the Sun
  const returnRatio = 1 - clamped;
  if (returnRatio < 0.22) {
    const k = returnRatio / 0.22;
    const r = lerpChannel(228, 255, k);
    const g = lerpChannel(218, 134 + colorSeed * 32, k);
    const b = lerpChannel(252, 54, k);
    return `${r}, ${g}, ${b}`;
  }
  const k = (returnRatio - 0.22) / 0.78;
  const r = lerpChannel(255, 252, k);
  const g = lerpChannel(134 + colorSeed * 32, 72 + colorSeed * 38, k);
  const b = lerpChannel(54, 22, k);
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
 * Unified full-viewport 2D canvas controller where the exact same star particles:
 * - Stay fixed in viewport coordinates when scrolling;
 * - Scatter outward along spiral arms from the fixed top-right toggle Sun (`t`: 0 -> 1);
 * - Return along the EXACT inverse of their scattering curve (`t`: 1 -> 0) back into the toggle Sun!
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
  const MAX_STAGGER_SEC = 0.22;
  let width = 800;
  let height = 600;
  let dpr = 1;
  let originX = 720;
  let originY = 44;
  let sunRadiusPx = 22;
  let mode: EclipseBurstDirection = initialDark ? "toDark" : "toLight";
  let eclipseProgress = initialDark ? 1 : 0;
  let rafId = 0;
  let lastNow = performance.now();
  let timeSec = 0;
  let seedCounter = 20261231;
  let disposed = false;

  const syncParticleGeometry = (p: UnifiedStarParticle) => {
    const tx = p.homeNx * width;
    const ty = p.homeNy * height;
    const dx = tx - originX;
    const dy = ty - originY;
    p.homeRadius = Math.max(sunRadiusPx * 1.4, Math.hypot(dx, dy));
    p.homeAngle = Math.atan2(dy, dx);
    p.sunStartRadius = Math.max(6, sunRadiusPx * 0.52);
  };

  const buildParticles = (): UnifiedStarParticle[] => {
    const rand = createSeededRng(seedCounter);
    const list: UnifiedStarParticle[] = [];
    for (let i = 0; i < STAR_COUNT; i += 1) {
      const homeNx = 0.02 + rand() * 0.96;
      const homeNy = 0.02 + rand() * 0.96;
      const colorSeed = rand();
      const particle: UnifiedStarParticle = {
        homeNx,
        homeNy,
        sunStartRadius: 12,
        homeRadius: 100,
        homeAngle: 0,
        swirlArc: 2.0 + rand() * 1.55,
        t: initialDark ? 1 : 0,
        prevX: homeNx * width,
        prevY: homeNy * height,
        duration: 1.2 + rand() * 0.65,
        delay: rand() * MAX_STAGGER_SEC,
        delayTimer: 0,
        size: 0.72 + Math.pow(rand(), 2.6) * 2.05,
        baseAlpha: 0.28 + rand() * 0.68,
        twinklePhase: rand() * Math.PI * 2,
        twinkleSpeed: 0.9 + rand() * 1.7,
        colorSeed,
        settledTint: pickSettledStarTint(colorSeed),
      };
      syncParticleGeometry(particle);
      const pt = evaluateSpiralPoint(particle, particle.t, originX, originY);
      particle.prevX = pt.x;
      particle.prevY = pt.y;
      list.push(particle);
    }
    return list;
  };

  const particles: UnifiedStarParticle[] = buildParticles();

  const renderFrame = (now: number) => {
    rafId = 0;
    if (disposed || !ctx) return;

    const dt = Math.min(Math.max((now - lastNow) / 1000, 0), 0.05);
    lastNow = now;
    timeSec += dt;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const targetT = mode === "toDark" ? 1 : 0;
    let anyInFlight = false;
    ctx.lineCap = "round";

    for (const p of particles) {
      const moving = p.t !== targetT;
      if (moving) {
        anyInFlight = true;
        if (p.delayTimer > 0) {
          p.delayTimer = Math.max(0, p.delayTimer - dt);
        } else {
          const stepT = prefersReducedMotion ? 1 : dt / Math.max(0.05, p.duration);
          if (mode === "toDark") {
            p.t = Math.min(1, p.t + stepT);
          } else {
            p.t = Math.max(0, p.t - stepT);
          }
        }
      }

      // Fully inside Sun core in Light mode -> hidden
      if (p.t <= 0.002 && targetT === 0) {
        continue;
      }

      const pt = evaluateSpiralPoint(p, p.t, originX, originY);
      const vx = pt.x - p.prevX;
      const vy = pt.y - p.prevY;
      const speedPx = Math.hypot(vx, vy);

      if (moving && speedPx > 1.1) {
        // Near t = 0 (entering/exiting Sun rim), fade cleanly into the Sun's bright glow
        const sunEdgeFade = Math.min(1, p.t / 0.14);
        const streakAlpha = Math.max(
          0,
          Math.min(0.95, sunEdgeFade * (0.62 + p.baseAlpha * 0.36)),
        );
        const rgb = sampleFlightRgb(mode, p.t, p.colorSeed, p.settledTint);
        const trailFactor = 2.4;
        const tailX = pt.x - vx * trailFactor;
        const tailY = pt.y - vy * trailFactor;

        ctx.strokeStyle = `rgba(${rgb}, ${streakAlpha.toFixed(3)})`;
        ctx.lineWidth = Math.max(0.9, p.size * (1.12 - p.t * 0.25));
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.lineTo(pt.x, pt.y);
        ctx.stroke();
      } else if (p.t > 0.05) {
        const twinkle = prefersReducedMotion
          ? 0.88
          : 0.66 + 0.34 * Math.sin(timeSec * p.twinkleSpeed + p.twinklePhase);
        const visibility =
          mode === "toDark" ? p.t : Math.min(p.t, Math.max(0, eclipseProgress));
        const alpha = p.baseAlpha * twinkle * visibility;
        if (alpha > 0.015) {
          ctx.fillStyle = `rgba(${p.settledTint}, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      p.prevX = pt.x;
      p.prevY = pt.y;
    }

    const shouldKeepRunning =
      anyInFlight ||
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
    sunRadiusPx = Math.max(12, nextSunRadiusPx);
    mode = direction;

    if (direction === "toDark") {
      // Freshly scatter particles that are currently back inside the Sun; preserve in-flight reversals seamlessly
      seedCounter += 7919;
      const rand = createSeededRng(seedCounter);
      for (const p of particles) {
        if (p.t <= 0.02) {
          p.homeNx = 0.02 + rand() * 0.96;
          p.homeNy = 0.02 + rand() * 0.96;
          p.swirlArc = 2.0 + rand() * 1.55;
          p.duration = 1.15 + rand() * 0.65;
          p.delay = rand() * MAX_STAGGER_SEC;
          syncParticleGeometry(p);
          p.t = prefersReducedMotion ? 1 : 0;
          const pt = evaluateSpiralPoint(p, p.t, originX, originY);
          p.prevX = pt.x;
          p.prevY = pt.y;
        }
        p.delayTimer = prefersReducedMotion ? 0 : p.delay;
      }
    } else {
      // Exact inverse return: keep each star's exact spiral curve (homeRadius, homeAngle, swirlArc)
      // and reverse stagger so outer/late stars peel inward first along the mirrored path into the Sun!
      for (const p of particles) {
        syncParticleGeometry(p);
        p.delayTimer = prefersReducedMotion
          ? 0
          : Math.max(0, MAX_STAGGER_SEC - p.delay) * 0.65;
        if (prefersReducedMotion) {
          p.t = 0;
        }
        const pt = evaluateSpiralPoint(p, p.t, originX, originY);
        p.prevX = pt.x;
        p.prevY = pt.y;
      }
    }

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
    sunRadiusPx = Math.max(12, nextSunRadiusPx);
    for (const p of particles) {
      syncParticleGeometry(p);
    }
  };

  const resize = (nextWidth: number, nextHeight: number, nextDpr: number) => {
    if (disposed) return;
    width = Math.max(1, nextWidth);
    height = Math.max(1, nextHeight);
    dpr = Math.max(1, Math.min(nextDpr, 2));

    const backingW = Math.round(width * dpr);
    const backingH = Math.round(height * dpr);
    if (canvas.width !== backingW || canvas.height !== backingH) {
      canvas.width = backingW;
      canvas.height = backingH;
    }

    for (const p of particles) {
      syncParticleGeometry(p);
      const pt = evaluateSpiralPoint(p, p.t, originX, originY);
      p.prevX = pt.x;
      p.prevY = pt.y;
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
