export type EclipseBurstDirection = "toDark" | "toLight";

interface VortexParticle {
  angle: number;
  radius: number;
  prevX: number;
  prevY: number;
  radialSpeed: number;
  angularSpeed: number;
  size: number;
  life: number;
  maxLife: number;
  hueSeed: number;
  direction: EclipseBurstDirection;
}

interface AmbientStar {
  nx: number;
  ny: number;
  size: number;
  baseAlpha: number;
  phase: number;
  speed: number;
  tint: string;
}

export interface EclipseVortexController {
  triggerBurst: (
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

function buildAmbientStars(count: number): AmbientStar[] {
  const rand = createSeededRng(90210404);
  const stars: AmbientStar[] = [];
  for (let i = 0; i < count; i += 1) {
    const roll = rand();
    let tint = "235, 242, 255";
    if (roll < 0.2) {
      tint = "186, 214, 255";
    } else if (roll < 0.36) {
      tint = "255, 241, 214";
    } else if (roll < 0.48) {
      tint = "226, 206, 255";
    }
    stars.push({
      nx: rand(),
      ny: rand(),
      size: 0.7 + Math.pow(rand(), 2.8) * 2.1,
      baseAlpha: 0.22 + rand() * 0.68,
      phase: rand() * Math.PI * 2,
      speed: 0.9 + rand() * 1.8,
      tint,
    });
  }
  return stars;
}

function lerpChannel(a: number, b: number, t: number): number {
  return Math.round(a + (b - a) * t);
}

/**
 * Interpolates a 3-stop RGB gradient for the spiral vortex particles:
 * - toDark: brilliant solar gold -> rose magenta -> electric indigo-violet starlight
 * - toLight: vivid vermilion-orange -> bright tangerine -> soft warm solar amber
 */
function sampleParticleRgb(
  direction: EclipseBurstDirection,
  lifeRatio: number,
  hueSeed: number,
): string {
  const t = Math.max(0, Math.min(1, lifeRatio));
  if (direction === "toDark") {
    if (t < 0.42) {
      const k = t / 0.42;
      const r = lerpChannel(255, 242, k);
      const g = lerpChannel(228 - hueSeed * 36, 128, k);
      const b = lerpChannel(138 - hueSeed * 42, 168 + hueSeed * 30, k);
      return `${r}, ${g}, ${b}`;
    }
    const k = (t - 0.42) / 0.58;
    const r = lerpChannel(242, 128 + hueSeed * 65, k);
    const g = lerpChannel(128, 138 + hueSeed * 52, k);
    const b = lerpChannel(184, 255, k);
    return `${r}, ${g}, ${b}`;
  }

  // toLight: fiery tangerine/coral-orange streaks over the warm bright backdrop
  const r = lerpChannel(255, 248, t);
  const g = lerpChannel(116 + hueSeed * 48, 86 + hueSeed * 32, t);
  const b = lerpChannel(34 + hueSeed * 20, 26, t);
  return `${r}, ${g}, ${b}`;
}

/**
 * Interpolates the 404/page backdrop RGB color continuously across eclipse progress (0..1):
 * 0.0 -> warm alabaster daylight (#edece7)
 * 0.45 -> twilight slate-blue (#3f465e)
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
 * Safe no-op in headless/JSDOM or browsers without Web Audio.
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

    // Soft resonant swell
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
 * Full-viewport 2D canvas controller rendering the swirling solar eclipse spark
 * vortex and persistent twinkling deep-space starfield around the toggle's Sun.
 */
export function createEclipseVortexController(
  canvas: HTMLCanvasElement,
  prefersReducedMotion: boolean,
): EclipseVortexController | null {
  let ctx: CanvasRenderingContext2D | null = null;
  try {
    ctx = canvas.getContext("2d");
  } catch {
    return null;
  }
  if (!ctx) return null;

  const stars = buildAmbientStars(190);
  let particles: VortexParticle[] = [];
  let width = 800;
  let height = 600;
  let dpr = 1;
  let originX = 400;
  let originY = 300;
  let sunRadiusPx = 30;
  let eclipseProgress = 0;
  let rafId = 0;
  let lastNow = performance.now();
  let timeSec = 0;
  let disposed = false;

  const renderFrame = (now: number) => {
    rafId = 0;
    if (disposed || !ctx) return;

    const dt = Math.min(Math.max((now - lastNow) / 1000, 0), 0.05);
    lastNow = now;
    timeSec += dt;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    // 1. Persistent twinkling deep-space starfield as eclipse darkens
    const starFade = Math.max(0, Math.min(1, (eclipseProgress - 0.35) / 0.65));
    if (starFade > 0.01) {
      for (const star of stars) {
        const twinkle = prefersReducedMotion
          ? 0.88
          : 0.68 + 0.32 * Math.sin(timeSec * star.speed + star.phase);
        const alpha = star.baseAlpha * twinkle * starFade;
        const sx = star.nx * width;
        const sy = star.ny * height;
        ctx.fillStyle = `rgba(${star.tint}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, star.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 2. Swirling solar eclipse / dawn spark streaks
    if (particles.length > 0) {
      ctx.lineCap = "round";
      const surviving: VortexParticle[] = [];

      for (const p of particles) {
        p.life += dt;
        if (p.life >= p.maxLife) continue;

        const lifeRatio = p.life / p.maxLife;
        const swirlDrag = Math.exp(
          -dt * (p.direction === "toDark" ? 1.15 : 1.7),
        );
        p.angularSpeed *= swirlDrag;
        p.radialSpeed *= Math.exp(-dt * 0.45);
        p.angle += p.angularSpeed * dt;
        p.radius += p.radialSpeed * dt;

        const x = originX + Math.cos(p.angle) * p.radius;
        const y = originY + Math.sin(p.angle) * p.radius;

        // Extend trail slightly behind current velocity vector for crisp curved streaks
        const dx = x - p.prevX;
        const dy = y - p.prevY;
        const trailScale = p.direction === "toDark" ? 2.4 : 2.1;
        const tailX = x - dx * trailScale;
        const tailY = y - dy * trailScale;

        const fadeIn = Math.min(1, p.life / 0.07);
        const fadeOut = Math.pow(
          1 - lifeRatio,
          p.direction === "toDark" ? 1.35 : 1.15,
        );
        const alpha = Math.max(0, Math.min(1, fadeIn * fadeOut * 0.92));

        const rgb = sampleParticleRgb(p.direction, lifeRatio, p.hueSeed);
        ctx.strokeStyle = `rgba(${rgb}, ${alpha.toFixed(3)})`;
        ctx.lineWidth = p.size * (1 - lifeRatio * 0.35);
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.lineTo(x, y);
        ctx.stroke();

        p.prevX = x;
        p.prevY = y;
        surviving.push(p);
      }
      particles = surviving;
    }

    const needsNextFrame =
      particles.length > 0 || (!prefersReducedMotion && starFade > 0.02);
    if (needsNextFrame) {
      rafId = window.requestAnimationFrame(renderFrame);
    }
  };

  const scheduleFrame = () => {
    if (disposed || rafId !== 0) return;
    lastNow = performance.now();
    rafId = window.requestAnimationFrame(renderFrame);
  };

  const triggerBurst = (
    direction: EclipseBurstDirection,
    nextOriginX: number,
    nextOriginY: number,
    nextSunRadiusPx: number,
  ) => {
    originX = nextOriginX;
    originY = nextOriginY;
    sunRadiusPx = Math.max(16, nextSunRadiusPx);
    if (prefersReducedMotion) {
      scheduleFrame();
      return;
    }

    const count = direction === "toDark" ? 380 : 280;
    const maxScreenDist = Math.hypot(width, height) * 0.65;
    const rand = createSeededRng(Math.floor(performance.now()) + count);

    for (let i = 0; i < count; i += 1) {
      const angle = rand() * Math.PI * 2;
      const startRadius = sunRadiusPx * (0.94 + rand() * 0.85);
      const speedTier = 0.35 + Math.pow(rand(), 1.3) * 1.15;
      const radialSpeed =
        (direction === "toDark" ? 210 : 195) *
        speedTier *
        Math.max(0.75, Math.min(1.5, maxScreenDist / 680));
      const spinSign = direction === "toDark" ? -1 : 1;
      const angularSpeed =
        spinSign * (direction === "toDark" ? 1.85 : 1.65) * (0.65 + rand() * 0.9);
      const sx = originX + Math.cos(angle) * startRadius;
      const sy = originY + Math.sin(angle) * startRadius;

      particles.push({
        angle,
        radius: startRadius,
        prevX: sx,
        prevY: sy,
        radialSpeed,
        angularSpeed,
        size: direction === "toDark" ? 1.35 + rand() * 1.85 : 1.45 + rand() * 1.65,
        life: 0,
        maxLife:
          direction === "toDark"
            ? 1.15 + rand() * 0.95
            : 0.78 + rand() * 0.55,
        hueSeed: rand(),
        direction,
      });
    }

    // Cap particle pool to avoid unbounded memory during rapid toggling
    if (particles.length > 760) {
      particles.splice(0, particles.length - 760);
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
    sunRadiusPx = Math.max(16, nextSunRadiusPx);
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
    triggerBurst,
    setProgress,
    setOrigin,
    resize,
    dispose,
  };
}
