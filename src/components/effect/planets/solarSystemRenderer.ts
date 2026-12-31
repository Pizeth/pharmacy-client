import {
  CELESTIAL_FRAGMENT_SHADER_WEBGL1,
  CELESTIAL_FRAGMENT_SHADER_WEBGL2,
  type CelestialBodyKind,
  getBodyKindId,
  PLANET_TEXTURE_URLS,
} from "./celestialRenderer";
import {
  EARTH_FRAGMENT_SHADER_WEBGL1,
  EARTH_FRAGMENT_SHADER_WEBGL2,
  EARTH_TEXTURE_URLS,
} from "./earthRenderer";
import {
  type BodyQuadProjection,
  computeBodyQuadBounds,
  computeCameraSpaceOrientation,
  computeCameraSpaceSunDirection,
  computeEarthSolarSystemOrientation,
  computeMoonAscNodeDeg,
  computeOrbitRingVertices,
  computeSolarSystemPositions,
  computeTidallyLockedOrientation,
  DEG_TO_RAD,
  dot3,
  getSolarSystemBody,
  J2000_EPOCH_MS,
  SECONDS_PER_DAY,
  SOLAR_SYSTEM_BODIES,
  type SolarCameraState,
  type SolarSystemBodyId,
  type SolarSystemFocusId,
  TWO_PI,
  type Vec3,
} from "./solarSystemData";
import {
  createPlaceholderTexture,
  linkWebGLProgram,
  resizeWebGLCanvas,
  toNullable,
  uploadEquirectTexture,
  type WebGLContext,
} from "./webglUtils";

export type SolarSystemSceneMode = "full" | "earth-moon";

export interface SolarSystemRendererOptions {
  /** "full" renders all 10 bodies + sky; "earth-moon" renders Earth centered at origin with its orbiting Moon. */
  scene?: SolarSystemSceneMode;
  /** Clear canvas to transparent RGBA(0, 0, 0, 0) and omit internal skybox so page background shows through. */
  transparentBackground?: boolean;
}

export interface SolarSystemRenderParams {
  camera: SolarCameraState;
  /** Simulated UTC epoch timestamp in milliseconds (starts at Date.now() at 1x real speed). */
  simEpochMs: number;
  realTimeSec: number;
  showOrbits: boolean;
  focusedId: SolarSystemFocusId;
  hoveredId: SolarSystemBodyId | null;
  viewportWidth: number;
  viewportHeight: number;
  dpr: number;
  /** Optional RGBA override for orbit path tint (useful for light/dark transparent scenes). */
  orbitLineTint?: readonly [number, number, number, number];
}

export interface SolarSystemFrameResult {
  positions: Map<SolarSystemBodyId, Vec3>;
  /** Visible projected bodies sorted nearest-to-farthest for hit-testing & HUD labels. */
  projectedBodies: readonly BodyQuadProjection[];
}

export interface SolarSystemWebGLController {
  render: (params: SolarSystemRenderParams) => SolarSystemFrameResult;
  resize: (width: number, height: number) => void;
  dispose: () => void;
}

const BOUNDED_QUAD_VERT_WEBGL2 = `#version 300 es
precision highp float;

in vec2 aPos;
uniform vec4 uBounds;
out vec2 vNdc;

void main() {
  vNdc = aPos;
  gl_Position = vec4(uBounds.xy + aPos * uBounds.zw, 0.0, 1.0);
}
`;

const BOUNDED_QUAD_VERT_WEBGL1 = `
precision highp float;

attribute vec2 aPos;
uniform vec4 uBounds;
varying vec2 vNdc;

void main() {
  vNdc = aPos;
  gl_Position = vec4(uBounds.xy + aPos * uBounds.zw, 0.0, 1.0);
}
`;

const STAR_VERT_WEBGL2 = `#version 300 es
precision highp float;

in vec3 aWorldPos;
in vec3 aColor;
in float aSize;

uniform mat4 uViewProj;
uniform float uDpr;
uniform float uTime;
uniform float uRotAngle;

out vec3 vColor;
out float vTwinkle;

void main() {
  float c = cos(uRotAngle);
  float s = sin(uRotAngle);
  vec3 pos = vec3(
    aWorldPos.x * c + aWorldPos.z * s,
    aWorldPos.y,
    -aWorldPos.x * s + aWorldPos.z * c
  );
  gl_Position = uViewProj * vec4(pos, 1.0);
  float phase = aWorldPos.x * 13.7 + aWorldPos.y * 29.1 + aWorldPos.z * 7.3;
  vTwinkle = 0.84 + 0.16 * sin(uTime * 1.4 + phase);
  vColor = aColor;
  gl_PointSize = clamp(aSize * uDpr, 1.0, 6.0);
}
`;

const STAR_FRAG_WEBGL2 = `#version 300 es
precision highp float;

in vec3 vColor;
in float vTwinkle;
out vec4 fragColor;

void main() {
  vec2 d = gl_PointCoord - vec2(0.5);
  float r2 = dot(d, d);
  if (r2 > 0.25) discard;
  float alpha = exp(-r2 * 15.0) * vTwinkle;
  fragColor = vec4(vColor * alpha, alpha);
}
`;

const STAR_VERT_WEBGL1 = `
precision highp float;

attribute vec3 aWorldPos;
attribute vec3 aColor;
attribute float aSize;

uniform mat4 uViewProj;
uniform float uDpr;
uniform float uTime;
uniform float uRotAngle;

varying vec3 vColor;
varying float vTwinkle;

void main() {
  float c = cos(uRotAngle);
  float s = sin(uRotAngle);
  vec3 pos = vec3(
    aWorldPos.x * c + aWorldPos.z * s,
    aWorldPos.y,
    -aWorldPos.x * s + aWorldPos.z * c
  );
  gl_Position = uViewProj * vec4(pos, 1.0);
  float phase = aWorldPos.x * 13.7 + aWorldPos.y * 29.1 + aWorldPos.z * 7.3;
  vTwinkle = 0.84 + 0.16 * sin(uTime * 1.4 + phase);
  vColor = aColor;
  gl_PointSize = clamp(aSize * uDpr, 1.0, 6.0);
}
`;

const STAR_FRAG_WEBGL1 = `
precision highp float;

varying vec3 vColor;
varying float vTwinkle;

void main() {
  vec2 d = gl_PointCoord - vec2(0.5);
  float r2 = dot(d, d);
  if (r2 > 0.25) discard;
  float alpha = exp(-r2 * 15.0) * vTwinkle;
  gl_FragColor = vec4(vColor * alpha, alpha);
}
`;

const LINE_VERT_WEBGL2 = `#version 300 es
precision highp float;

in vec3 aWorldPos;
uniform mat4 uViewProj;
uniform vec3 uOffset;

void main() {
  gl_Position = uViewProj * vec4(aWorldPos + uOffset, 1.0);
}
`;

const LINE_FRAG_WEBGL2 = `#version 300 es
precision highp float;

uniform vec4 uColor;
out vec4 fragColor;

void main() {
  fragColor = vec4(uColor.rgb * uColor.a, uColor.a);
}
`;

const LINE_VERT_WEBGL1 = `
precision highp float;

attribute vec3 aWorldPos;
uniform mat4 uViewProj;
uniform vec3 uOffset;

void main() {
  gl_Position = uViewProj * vec4(aWorldPos + uOffset, 1.0);
}
`;

const LINE_FRAG_WEBGL1 = `
precision highp float;

uniform vec4 uColor;

void main() {
  gl_FragColor = vec4(uColor.rgb * uColor.a, uColor.a);
}
`;

function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/**
 * Generates deep-space stars on a distant celestial sphere (with a subtle tilted
 * Milky Way galactic band) packed as [x, y, z, r, g, b, size].
 */
function buildStarfieldData(count: number): Float32Array {
  const rand = createSeededRandom(20261231);
  const data = new Float32Array(count * 7);
  const skyRadius = 320;
  const tilt = 1.06; // ~61 deg galactic plane tilt
  const cosT = Math.cos(tilt);
  const sinT = Math.sin(tilt);

  for (let i = 0; i < count; i += 1) {
    const isBand = rand() < 0.36;
    const lon = rand() * TWO_PI;
    let lat: number;
    if (isBand) {
      // Narrow Gaussian-like spread around the Milky Way galactic plane
      const spread = (rand() + rand() + rand() - 1.5) * 0.24;
      lat = Math.max(-1.45, Math.min(1.45, spread));
    } else {
      lat = Math.asin(2 * rand() - 1);
    }

    const gx = Math.cos(lat) * Math.cos(lon);
    const gy = Math.sin(lat);
    const gz = Math.cos(lat) * Math.sin(lon);

    // Tilt galactic plane into ecliptic coordinates
    const wx = gx;
    const wy = gy * cosT - gz * sinT;
    const wz = gy * sinT + gz * cosT;

    const tintRoll = rand();
    let r = 0.88;
    let g = 0.92;
    let b = 1.0;
    if (tintRoll < 0.18) {
      r = 0.68;
      g = 0.82;
      b = 1.0;
    } else if (tintRoll < 0.34) {
      r = 1.0;
      g = 0.94;
      b = 0.82;
    } else if (tintRoll < 0.44) {
      r = 1.0;
      g = 0.8;
      b = 0.62;
    }

    const brightness = isBand ? 0.34 + rand() * 0.48 : 0.3 + rand() * 0.7;
    const size = isBand ? 1.1 + rand() * 1.4 : 1.15 + Math.pow(rand(), 3.2) * 2.5;
    const base = i * 7;
    data[base] = wx * skyRadius;
    data[base + 1] = wy * skyRadius;
    data[base + 2] = wz * skyRadius;
    data[base + 3] = r * brightness;
    data[base + 4] = g * brightness;
    data[base + 5] = b * brightness;
    data[base + 6] = size;
  }
  return data;
}

/**
 * Generates Main Asteroid Belt rocky dust particles between Mars and Jupiter.
 */
function buildAsteroidBeltData(count: number): Float32Array {
  const rand = createSeededRandom(4049913);
  const data = new Float32Array(count * 7);

  for (let i = 0; i < count; i += 1) {
    const angle = rand() * TWO_PI;
    const radius = 20.6 + (rand() + rand()) * 1.45;
    const y = (rand() - 0.5) * 0.95;
    const brightness = 0.24 + rand() * 0.28;
    const base = i * 7;
    data[base] = Math.cos(angle) * radius;
    data[base + 1] = y;
    data[base + 2] = -Math.sin(angle) * radius;
    data[base + 3] = 0.76 * brightness;
    data[base + 4] = 0.72 * brightness;
    data[base + 5] = 0.66 * brightness;
    data[base + 6] = 1.1 + rand() * 1.15;
  }
  return data;
}

/**
 * Builds a column-major right-handed perspective * view 4x4 matrix.
 * When `ignoreTranslation` is true, renders the skybox starfield at infinity.
 */
function buildViewProjMatrix(
  camera: SolarCameraState,
  aspect: number,
  near: number,
  far: number,
  ignoreTranslation: boolean,
): Float32Array {
  const f = 1 / camera.fovTanHalf;
  const px = f / Math.max(aspect, 0.1);
  const py = f;
  const nf = 1 / (near - far);
  const p22 = (far + near) * nf;
  const p23 = 2 * far * near * nf;

  const r = camera.right;
  const u = camera.up;
  const b = camera.back;
  const tx = ignoreTranslation ? 0 : -dot3(r, camera.position);
  const ty = ignoreTranslation ? 0 : -dot3(u, camera.position);
  const tz = ignoreTranslation ? 0 : -dot3(b, camera.position);

  return new Float32Array([
    px * r[0],
    py * u[0],
    p22 * b[0],
    -b[0],

    px * r[1],
    py * u[1],
    p22 * b[1],
    -b[1],

    px * r[2],
    py * u[2],
    p22 * b[2],
    -b[2],

    px * tx,
    py * ty,
    p22 * tz + p23,
    -tz,
  ]);
}

function createBufferWithData(
  gl: WebGLContext,
  data: Float32Array,
): WebGLBuffer | null {
  const buffer = toNullable(gl.createBuffer());
  if (!buffer) return null;
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  return buffer;
}

interface OrbitRingGpu {
  bodyId: SolarSystemBodyId;
  parentId: SolarSystemBodyId | null;
  buffer: WebGLBuffer;
  vertexCount: number;
  baseColor: readonly [number, number, number, number];
}

export function createSolarSystemWebGLRenderer(
  canvas: HTMLCanvasElement,
  onAssetReady?: () => void,
  options?: SolarSystemRendererOptions,
): SolarSystemWebGLController | null {
  const sceneMode: SolarSystemSceneMode = options?.scene ?? "full";
  const isEarthMoonOnly = sceneMode === "earth-moon";
  const transparentBg = options?.transparentBackground ?? false;
  const activeBodies = isEarthMoonOnly
    ? SOLAR_SYSTEM_BODIES.filter(
        (body) => body.id === "earth" || body.id === "moon",
      )
    : SOLAR_SYSTEM_BODIES;

  const contextOptions: WebGLContextAttributes = {
    alpha: transparentBg,
    antialias: true,
    depth: false,
    stencil: false,
    premultipliedAlpha: true,
    powerPreference: "high-performance",
  };

  let gl: WebGLContext | null = null;
  let isWebGL2 = false;
  try {
    const gl2 = canvas.getContext("webgl2", contextOptions);
    if (gl2) {
      gl = gl2;
      isWebGL2 = true;
    } else {
      gl =
        canvas.getContext("webgl", contextOptions) ??
        (canvas.getContext(
          "experimental-webgl",
          contextOptions,
        ) as WebGLRenderingContext | null);
    }
  } catch {
    return null;
  }

  if (!gl) return null;

  const earthProgram = linkWebGLProgram(
    gl,
    isWebGL2 ? BOUNDED_QUAD_VERT_WEBGL2 : BOUNDED_QUAD_VERT_WEBGL1,
    isWebGL2 ? EARTH_FRAGMENT_SHADER_WEBGL2 : EARTH_FRAGMENT_SHADER_WEBGL1,
  );
  const celestialProgram = linkWebGLProgram(
    gl,
    isWebGL2 ? BOUNDED_QUAD_VERT_WEBGL2 : BOUNDED_QUAD_VERT_WEBGL1,
    isWebGL2
      ? CELESTIAL_FRAGMENT_SHADER_WEBGL2
      : CELESTIAL_FRAGMENT_SHADER_WEBGL1,
  );
  const starProgram = linkWebGLProgram(
    gl,
    isWebGL2 ? STAR_VERT_WEBGL2 : STAR_VERT_WEBGL1,
    isWebGL2 ? STAR_FRAG_WEBGL2 : STAR_FRAG_WEBGL1,
  );
  const lineProgram = linkWebGLProgram(
    gl,
    isWebGL2 ? LINE_VERT_WEBGL2 : LINE_VERT_WEBGL1,
    isWebGL2 ? LINE_FRAG_WEBGL2 : LINE_FRAG_WEBGL1,
  );

  if (!earthProgram || !celestialProgram || !starProgram || !lineProgram) {
    if (earthProgram) gl.deleteProgram(earthProgram);
    if (celestialProgram) gl.deleteProgram(celestialProgram);
    if (starProgram) gl.deleteProgram(starProgram);
    if (lineProgram) gl.deleteProgram(lineProgram);
    return null;
  }

  const anisoExt =
    (gl.getExtension(
      "EXT_texture_filter_anisotropic",
    ) as EXT_texture_filter_anisotropic | null) ??
    (gl.getExtension(
      "WEBKIT_EXT_texture_filter_anisotropic",
    ) as EXT_texture_filter_anisotropic | null);
  const maxAnisotropy = anisoExt
    ? Math.min(8, gl.getParameter(anisoExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT))
    : 1;

  const quadBuffer = createBufferWithData(
    gl,
    new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
  );
  const starData =
    transparentBg || isEarthMoonOnly ? new Float32Array(0) : buildStarfieldData(1700);
  const starBuffer = createBufferWithData(gl, starData);
  const beltData =
    transparentBg || isEarthMoonOnly ? new Float32Array(0) : buildAsteroidBeltData(850);
  const beltBuffer = createBufferWithData(gl, beltData);

  if (!quadBuffer || !starBuffer || !beltBuffer) {
    if (quadBuffer) gl.deleteBuffer(quadBuffer);
    if (starBuffer) gl.deleteBuffer(starBuffer);
    if (beltBuffer) gl.deleteBuffer(beltBuffer);
    gl.deleteProgram(earthProgram);
    gl.deleteProgram(celestialProgram);
    gl.deleteProgram(starProgram);
    gl.deleteProgram(lineProgram);
    return null;
  }

  const orbitRings: OrbitRingGpu[] = [];
  let lastMoonAscNodeDeg = Number.NaN;
  const origin: Vec3 = [0, 0, 0];
  for (const body of activeBodies) {
    if (body.orbitRadius <= 0) continue;
    if (isEarthMoonOnly && body.id !== "moon") continue;
    const segments = body.parentId ? 96 : 160;
    const ringVerts = computeOrbitRingVertices(body, origin, segments);
    const buffer = createBufferWithData(gl, ringVerts);
    if (buffer) {
      orbitRings.push({
        bodyId: body.id,
        parentId: body.parentId,
        buffer,
        vertexCount: segments,
        baseColor: body.orbitColor,
      });
    }
  }

  // Uniform & attribute locations
  const earthLoc = {
    aPos: gl.getAttribLocation(earthProgram, "aPos"),
    uBounds: gl.getUniformLocation(earthProgram, "uBounds"),
    uDayTex: gl.getUniformLocation(earthProgram, "uDayTex"),
    uCloudsTex: gl.getUniformLocation(earthProgram, "uCloudsTex"),
    uLightsTex: gl.getUniformLocation(earthProgram, "uLightsTex"),
    uOceanMaskTex: gl.getUniformLocation(earthProgram, "uOceanMaskTex"),
    uResolution: gl.getUniformLocation(earthProgram, "uResolution"),
    uRotation: gl.getUniformLocation(earthProgram, "uRotation"),
    uCloudRotation: gl.getUniformLocation(earthProgram, "uCloudRotation"),
    uAxialTilt: gl.getUniformLocation(earthProgram, "uAxialTilt"),
    uPitch: gl.getUniformLocation(earthProgram, "uPitch"),
    uSunDir: gl.getUniformLocation(earthProgram, "uSunDir"),
    uTexturesReady: gl.getUniformLocation(earthProgram, "uTexturesReady"),
  };

  const celestialLoc = {
    aPos: gl.getAttribLocation(celestialProgram, "aPos"),
    uBounds: gl.getUniformLocation(celestialProgram, "uBounds"),
    uMainTex: gl.getUniformLocation(celestialProgram, "uMainTex"),
    uResolution: gl.getUniformLocation(celestialProgram, "uResolution"),
    uBodyKind: gl.getUniformLocation(celestialProgram, "uBodyKind"),
    uRotation: gl.getUniformLocation(celestialProgram, "uRotation"),
    uTime: gl.getUniformLocation(celestialProgram, "uTime"),
    uAxialTilt: gl.getUniformLocation(celestialProgram, "uAxialTilt"),
    uPitch: gl.getUniformLocation(celestialProgram, "uPitch"),
    uSunDir: gl.getUniformLocation(celestialProgram, "uSunDir"),
    uTexturesReady: gl.getUniformLocation(celestialProgram, "uTexturesReady"),
  };

  const starLoc = {
    aWorldPos: gl.getAttribLocation(starProgram, "aWorldPos"),
    aColor: gl.getAttribLocation(starProgram, "aColor"),
    aSize: gl.getAttribLocation(starProgram, "aSize"),
    uViewProj: gl.getUniformLocation(starProgram, "uViewProj"),
    uDpr: gl.getUniformLocation(starProgram, "uDpr"),
    uTime: gl.getUniformLocation(starProgram, "uTime"),
    uRotAngle: gl.getUniformLocation(starProgram, "uRotAngle"),
  };

  const lineLoc = {
    aWorldPos: gl.getAttribLocation(lineProgram, "aWorldPos"),
    uViewProj: gl.getUniformLocation(lineProgram, "uViewProj"),
    uOffset: gl.getUniformLocation(lineProgram, "uOffset"),
    uColor: gl.getUniformLocation(lineProgram, "uColor"),
  };

  // Textures & async loaders
  const placeholderTex = createPlaceholderTexture(gl, [120, 120, 130, 255]);
  const earthTextures = {
    day: createPlaceholderTexture(gl, [18, 56, 118, 255]),
    clouds: createPlaceholderTexture(gl, [0, 0, 0, 255]),
    lights: createPlaceholderTexture(gl, [0, 0, 0, 255]),
    oceanMask: createPlaceholderTexture(gl, [255, 255, 255, 255]),
  };
  const bodyTextures = new Map<SolarSystemBodyId, WebGLTexture | null>(
    isEarthMoonOnly
      ? [["moon", createPlaceholderTexture(gl, [145, 145, 148, 255])]]
      : [
          ["sun", createPlaceholderTexture(gl, [255, 168, 42, 255])],
          ["moon", createPlaceholderTexture(gl, [145, 145, 148, 255])],
          ["mars", createPlaceholderTexture(gl, [186, 102, 66, 255])],
          ["jupiter", createPlaceholderTexture(gl, [196, 162, 126, 255])],
        ],
  );
  const bodyTextureReady = new Map<SolarSystemBodyId, boolean>([
    ["sun", false],
    ["mercury", true],
    ["venus", true],
    ["earth", false],
    ["moon", false],
    ["mars", false],
    ["jupiter", false],
    ["saturn", true],
    ["uranus", true],
    ["neptune", true],
  ]);

  let disposed = false;
  let earthLoadedCount = 0;

  const texBundle = {
    gl,
    isWebGL2,
    program: earthProgram,
    quadBuffer,
    anisoExt,
    maxAnisotropy,
  };
  const isDisposed = () => disposed;
  const noopError = () => undefined;

  const onEarthTexLoaded = () => {
    earthLoadedCount += 1;
    if (earthLoadedCount === 4) {
      bodyTextureReady.set("earth", true);
    }
    onAssetReady?.();
  };

  uploadEquirectTexture({
    bundle: texBundle,
    unit: 0,
    targetTex: earthTextures.day,
    url: EARTH_TEXTURE_URLS.day,
    isDisposed,
    onSuccess: onEarthTexLoaded,
    onError: noopError,
  });
  uploadEquirectTexture({
    bundle: texBundle,
    unit: 1,
    targetTex: earthTextures.clouds,
    url: EARTH_TEXTURE_URLS.clouds,
    isDisposed,
    onSuccess: onEarthTexLoaded,
    onError: noopError,
  });
  uploadEquirectTexture({
    bundle: texBundle,
    unit: 2,
    targetTex: earthTextures.lights,
    url: EARTH_TEXTURE_URLS.lights,
    isDisposed,
    onSuccess: onEarthTexLoaded,
    onError: noopError,
  });
  uploadEquirectTexture({
    bundle: texBundle,
    unit: 3,
    targetTex: earthTextures.oceanMask,
    url: EARTH_TEXTURE_URLS.oceanMask,
    isDisposed,
    onSuccess: onEarthTexLoaded,
    onError: noopError,
  });

  const singleTexSpecs: readonly { id: SolarSystemBodyId; url: string }[] =
    isEarthMoonOnly
      ? [{ id: "moon", url: PLANET_TEXTURE_URLS.moon }]
      : [
          { id: "sun", url: PLANET_TEXTURE_URLS.sun },
          { id: "moon", url: PLANET_TEXTURE_URLS.moon },
          { id: "mars", url: PLANET_TEXTURE_URLS.mars },
          { id: "jupiter", url: PLANET_TEXTURE_URLS.jupiter },
        ];

  for (const spec of singleTexSpecs) {
    uploadEquirectTexture({
      bundle: texBundle,
      unit: 0,
      targetTex: bodyTextures.get(spec.id) ?? null,
      url: spec.url,
      isDisposed,
      onSuccess: () => {
        bodyTextureReady.set(spec.id, true);
        onAssetReady?.();
      },
      onError: noopError,
    });
  }

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  if (transparentBg) {
    gl.clearColor(0, 0, 0, 0);
  } else {
    gl.clearColor(0.008, 0.014, 0.032, 1.0);
  }

  const resize = (width: number, height: number) => {
    if (disposed) return;
    resizeWebGLCanvas(canvas, gl, width, height);
  };

  const drawPointCloud = (
    buffer: WebGLBuffer,
    count: number,
    viewProj: Float32Array,
    dpr: number,
    timeSec: number,
    rotAngle: number,
  ) => {
    gl.useProgram(starProgram);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    const stride = 7 * 4;
    if (starLoc.aWorldPos >= 0) {
      gl.enableVertexAttribArray(starLoc.aWorldPos);
      gl.vertexAttribPointer(starLoc.aWorldPos, 3, gl.FLOAT, false, stride, 0);
    }
    if (starLoc.aColor >= 0) {
      gl.enableVertexAttribArray(starLoc.aColor);
      gl.vertexAttribPointer(starLoc.aColor, 3, gl.FLOAT, false, stride, 12);
    }
    if (starLoc.aSize >= 0) {
      gl.enableVertexAttribArray(starLoc.aSize);
      gl.vertexAttribPointer(starLoc.aSize, 1, gl.FLOAT, false, stride, 24);
    }
    gl.uniformMatrix4fv(starLoc.uViewProj, false, viewProj);
    gl.uniform1f(starLoc.uDpr, dpr);
    gl.uniform1f(starLoc.uTime, timeSec);
    gl.uniform1f(starLoc.uRotAngle, rotAngle);
    gl.drawArrays(gl.POINTS, 0, count);
    if (starLoc.aWorldPos >= 0) gl.disableVertexAttribArray(starLoc.aWorldPos);
    if (starLoc.aColor >= 0) gl.disableVertexAttribArray(starLoc.aColor);
    if (starLoc.aSize >= 0) gl.disableVertexAttribArray(starLoc.aSize);
  };

  const drawOrbitLines = (
    viewProj: Float32Array,
    positions: Map<SolarSystemBodyId, Vec3>,
    focusedId: SolarSystemFocusId,
    hoveredId: SolarSystemBodyId | null,
    tintOverride?: readonly [number, number, number, number],
  ) => {
    gl.useProgram(lineProgram);
    gl.uniformMatrix4fv(lineLoc.uViewProj, false, viewProj);

    for (const ring of orbitRings) {
      const offset = ring.parentId
        ? (positions.get(ring.parentId) ?? origin)
        : origin;
      const color = tintOverride ?? ring.baseColor;
      const isHighlighted =
        focusedId === ring.bodyId || hoveredId === ring.bodyId;
      const alpha = isHighlighted
        ? Math.min(0.88, color[3] * 2.2)
        : color[3];
      gl.bindBuffer(gl.ARRAY_BUFFER, ring.buffer);
      if (lineLoc.aWorldPos >= 0) {
        gl.enableVertexAttribArray(lineLoc.aWorldPos);
        gl.vertexAttribPointer(lineLoc.aWorldPos, 3, gl.FLOAT, false, 0, 0);
      }
      gl.uniform3f(lineLoc.uOffset, offset[0], offset[1], offset[2]);
      gl.uniform4f(lineLoc.uColor, color[0], color[1], color[2], alpha);
      gl.drawArrays(gl.LINE_LOOP, 0, ring.vertexCount);
    }

    if (lineLoc.aWorldPos >= 0) gl.disableVertexAttribArray(lineLoc.aWorldPos);
  };

  const bindQuadForProgram = (aPosLoc: number) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
    if (aPosLoc >= 0) {
      gl.enableVertexAttribArray(aPosLoc);
      gl.vertexAttribPointer(aPosLoc, 2, gl.FLOAT, false, 0, 0);
    }
  };

  const render = (params: SolarSystemRenderParams): SolarSystemFrameResult => {
    const j2000ElapsedSec = (params.simEpochMs - J2000_EPOCH_MS) / 1000;
    const rawPositions = computeSolarSystemPositions(j2000ElapsedSec);
    let positions = rawPositions;
    if (isEarthMoonOnly) {
      const rawEarth = rawPositions.get("earth") ?? origin;
      const rawMoon = rawPositions.get("moon") ?? [2.15, 0, 0];
      positions = new Map<SolarSystemBodyId, Vec3>([
        ["earth", origin],
        [
          "moon",
          [
            rawMoon[0] - rawEarth[0],
            rawMoon[1] - rawEarth[1],
            rawMoon[2] - rawEarth[2],
          ],
        ],
        ["sun", [-rawEarth[0], -rawEarth[1], -rawEarth[2]]],
      ]);
    }
    if (disposed || canvas.width < 2 || canvas.height < 2) {
      return { positions, projectedBodies: [] };
    }

    const aspect = params.viewportWidth / Math.max(params.viewportHeight, 1);
    const worldViewProj = buildViewProjMatrix(
      params.camera,
      aspect,
      0.15,
      650,
      false,
    );

    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    if (!transparentBg && !isEarthMoonOnly) {
      const skyViewProj = buildViewProjMatrix(
        params.camera,
        aspect,
        0.5,
        900,
        true,
      );

      // 1. Deep-space starfield & Milky Way band (at infinity)
      drawPointCloud(
        starBuffer,
        starData.length / 7,
        skyViewProj,
        params.dpr,
        params.realTimeSec,
        0,
      );

      // 2. Main Asteroid Belt dust ring (~4.6-year real average orbital period)
      const beltOrbitalAngle =
        (j2000ElapsedSec * (TWO_PI / (4.6 * 365.25 * SECONDS_PER_DAY))) %
        TWO_PI;
      drawPointCloud(
        beltBuffer,
        beltData.length / 7,
        worldViewProj,
        params.dpr,
        params.realTimeSec,
        beltOrbitalAngle,
      );
    }

    // 3. 3D orbital paths (keep Moon's inclined ring aligned to its live 18.6y regressing ascending node)
    if (params.showOrbits) {
      const moonAscNodeDeg = computeMoonAscNodeDeg(j2000ElapsedSec);
      const moonRing = orbitRings.find((r) => r.bodyId === "moon");
      if (
        moonRing &&
        (Number.isNaN(lastMoonAscNodeDeg) ||
          Math.abs(moonAscNodeDeg - lastMoonAscNodeDeg) > 0.25)
      ) {
        lastMoonAscNodeDeg = moonAscNodeDeg;
        const moonDef = getSolarSystemBody("moon");
        const updatedVerts = computeOrbitRingVertices(
          moonDef,
          origin,
          moonRing.vertexCount,
          moonAscNodeDeg,
        );
        gl.bindBuffer(gl.ARRAY_BUFFER, moonRing.buffer);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, updatedVerts);
      }
      drawOrbitLines(
        worldViewProj,
        positions,
        params.focusedId,
        params.hoveredId,
        params.orbitLineTint,
      );
    }

    // 4. Project active WebGL bodies & depth-sort farthest-to-nearest
    const projected: BodyQuadProjection[] = [];
    for (const body of activeBodies) {
      const worldPos = positions.get(body.id) ?? origin;
      const quad = computeBodyQuadBounds(
        worldPos,
        body,
        params.camera,
        aspect,
        params.viewportWidth,
        params.viewportHeight,
      );
      if (quad) projected.push(quad);
    }

    projected.sort((a, b) => b.depth - a.depth);
    const sunPos = positions.get("sun") ?? origin;
    const earthPos = positions.get("earth") ?? origin;

    for (const item of projected) {
      const { body } = item;
      const quadRes = Math.max(8, item.quadPx * params.dpr);

      if (body.id === "earth") {
        // Exact real-time UTC rotation & solstice axial tilt so day/night matches real Earth
        const earthOrientation = computeEarthSolarSystemOrientation(
          item.worldPos,
          sunPos,
          params.simEpochMs,
          body.axialTiltDeg * DEG_TO_RAD,
          params.camera,
          0,
        );
        const cloudDriftRad =
          (j2000ElapsedSec * (TWO_PI / (9.5 * SECONDS_PER_DAY))) % TWO_PI;
        const cloudOrientation = computeEarthSolarSystemOrientation(
          item.worldPos,
          sunPos,
          params.simEpochMs,
          body.axialTiltDeg * DEG_TO_RAD,
          params.camera,
          cloudDriftRad,
        );
        const sunDir = computeCameraSpaceSunDirection(
          item.worldPos,
          sunPos,
          params.camera,
        );

        gl.useProgram(earthProgram);
        bindQuadForProgram(earthLoc.aPos);
        gl.uniform4f(
          earthLoc.uBounds,
          item.clipX,
          item.clipY,
          item.halfClipW,
          item.halfClipH,
        );
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, earthTextures.day);
        gl.uniform1i(earthLoc.uDayTex, 0);

        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, earthTextures.clouds);
        gl.uniform1i(earthLoc.uCloudsTex, 1);

        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, earthTextures.lights);
        gl.uniform1i(earthLoc.uLightsTex, 2);

        gl.activeTexture(gl.TEXTURE3);
        gl.bindTexture(gl.TEXTURE_2D, earthTextures.oceanMask);
        gl.uniform1i(earthLoc.uOceanMaskTex, 3);

        gl.uniform2f(earthLoc.uResolution, quadRes, quadRes);
        gl.uniform1f(earthLoc.uRotation, earthOrientation.rotationRad);
        gl.uniform1f(earthLoc.uCloudRotation, cloudOrientation.rotationRad);
        gl.uniform1f(earthLoc.uAxialTilt, earthOrientation.axialTiltRad);
        gl.uniform1f(earthLoc.uPitch, earthOrientation.pitchRad);
        gl.uniform3f(earthLoc.uSunDir, sunDir[0], sunDir[1], sunDir[2]);
        gl.uniform1f(
          earthLoc.uTexturesReady,
          bodyTextureReady.get("earth") ? 1 : 0,
        );

        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        if (earthLoc.aPos >= 0) gl.disableVertexAttribArray(earthLoc.aPos);
      } else {
        const spinOmega =
          body.spinDurationSec !== 0 ? TWO_PI / body.spinDurationSec : 0;
        const spinRad = (j2000ElapsedSec * spinOmega) % TWO_PI;
        // Moon is 1:1 tidally locked so its Near Side (0° longitude) always faces Earth
        const orientation =
          body.id === "moon"
            ? computeTidallyLockedOrientation(
                item.worldPos,
                earthPos,
                body.axialTiltDeg * DEG_TO_RAD,
                params.camera,
              )
            : computeCameraSpaceOrientation(
                body.axialTiltDeg * DEG_TO_RAD,
                spinRad,
                params.camera,
              );
        // Moon receives virtually parallel solar rays with Earth (Earth-Moon is 0.25% of 1 AU)
        let sunDir: readonly [number, number, number];
        if (body.id === "sun") {
          sunDir = [0, 0, 1];
        } else if (body.id === "moon") {
          sunDir = computeCameraSpaceSunDirection(
            earthPos,
            sunPos,
            params.camera,
          );
        } else {
          sunDir = computeCameraSpaceSunDirection(
            item.worldPos,
            sunPos,
            params.camera,
          );
        }
        const bodyKind = body.id as CelestialBodyKind;
        const tex = bodyTextures.get(body.id) ?? placeholderTex;

        gl.useProgram(celestialProgram);
        bindQuadForProgram(celestialLoc.aPos);
        gl.uniform4f(
          celestialLoc.uBounds,
          item.clipX,
          item.clipY,
          item.halfClipW,
          item.halfClipH,
        );
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.uniform1i(celestialLoc.uMainTex, 0);

        gl.uniform2f(celestialLoc.uResolution, quadRes, quadRes);
        gl.uniform1i(celestialLoc.uBodyKind, getBodyKindId(bodyKind));
        gl.uniform1f(celestialLoc.uRotation, orientation.rotationRad);
        // Pass wall-clock uTime only for Sun corona/granulation; planetary spin is driven purely by NASA uRotation
        gl.uniform1f(
          celestialLoc.uTime,
          body.id === "sun" ? params.realTimeSec : 0,
        );
        gl.uniform1f(celestialLoc.uAxialTilt, orientation.axialTiltRad);
        gl.uniform1f(celestialLoc.uPitch, orientation.pitchRad);
        gl.uniform3f(celestialLoc.uSunDir, sunDir[0], sunDir[1], sunDir[2]);
        gl.uniform1f(
          celestialLoc.uTexturesReady,
          bodyTextureReady.get(body.id) ? 1 : 0,
        );

        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        if (celestialLoc.aPos >= 0) {
          gl.disableVertexAttribArray(celestialLoc.aPos);
        }
      }
    }

    // Return nearest-to-farthest for click picking and HUD labels
    const nearestFirst = [...projected].reverse();
    return {
      positions,
      projectedBodies: nearestFirst,
    };
  };

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    if (placeholderTex) gl.deleteTexture(placeholderTex);
    if (earthTextures.day) gl.deleteTexture(earthTextures.day);
    if (earthTextures.clouds) gl.deleteTexture(earthTextures.clouds);
    if (earthTextures.lights) gl.deleteTexture(earthTextures.lights);
    if (earthTextures.oceanMask) gl.deleteTexture(earthTextures.oceanMask);
    for (const tex of bodyTextures.values()) {
      if (tex) gl.deleteTexture(tex);
    }
    for (const ring of orbitRings) {
      gl.deleteBuffer(ring.buffer);
    }
    gl.deleteBuffer(quadBuffer);
    gl.deleteBuffer(starBuffer);
    gl.deleteBuffer(beltBuffer);
    gl.deleteProgram(earthProgram);
    gl.deleteProgram(celestialProgram);
    gl.deleteProgram(starProgram);
    gl.deleteProgram(lineProgram);
  };

  return {
    render,
    resize,
    dispose,
  };
}
