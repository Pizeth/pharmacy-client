export type Vec3 = readonly [number, number, number];

export type SolarSystemBodyId =
  | "sun"
  | "mercury"
  | "venus"
  | "earth"
  | "moon"
  | "mars"
  | "jupiter"
  | "saturn"
  | "uranus"
  | "neptune";

export type SolarSystemFocusId = "overview" | SolarSystemBodyId;

export interface SolarSystemBodyDef {
  id: SolarSystemBodyId;
  name: string;
  category: string;
  summary: string;
  accentColor: string;
  orbitColor: readonly [number, number, number, number];
  parentId: SolarSystemBodyId | null;
  orbitRadius: number;
  orbitInclinationDeg: number;
  orbitAscNodeDeg: number;
  initialOrbitRad: number;
  orbitalAngularSpeed: number;
  radius: number;
  shaderBodyRatio: number;
  axialTiltDeg: number;
  spinDurationSec: number;
  focusDistance: number;
  minZoomDistance: number;
}

export interface SolarCameraState {
  target: Vec3;
  position: Vec3;
  right: Vec3;
  up: Vec3;
  back: Vec3;
  yawRad: number;
  pitchRad: number;
  distance: number;
  fovTanHalf: number;
}

export interface ProjectedPoint {
  clipX: number;
  clipY: number;
  screenX: number;
  screenY: number;
  depth: number;
  pxPerUnit: number;
  inFront: boolean;
}

export interface BodyQuadProjection {
  body: SolarSystemBodyDef;
  worldPos: Vec3;
  clipX: number;
  clipY: number;
  halfClipW: number;
  halfClipH: number;
  screenX: number;
  screenY: number;
  bodyRadiusPx: number;
  quadPx: number;
  depth: number;
}

export interface CameraSpaceOrientation {
  axialTiltRad: number;
  pitchRad: number;
  rotationRad: number;
}

export const DEG_TO_RAD = Math.PI / 180;
export const TWO_PI = Math.PI * 2;
export const SOLAR_FOV_RAD = 44 * DEG_TO_RAD;
export const SOLAR_FOV_TAN_HALF = Math.tan(SOLAR_FOV_RAD * 0.5);

export const OVERVIEW_YAW_RAD = -0.34;
export const OVERVIEW_PITCH_RAD = 0.44;
export const OVERVIEW_DISTANCE = 108;
export const MIN_OVERVIEW_DISTANCE = 9;
export const MAX_CAMERA_DISTANCE = 195;
export const MAX_CAMERA_PITCH_RAD = 1.44;

/**
 * Active WebGL Solar System bodies (EarthSvg is intentionally excluded from
 * this 3D group while remaining available in the active planets folder).
 */
export const SOLAR_SYSTEM_BODIES: readonly SolarSystemBodyDef[] = [
  {
    id: "sun",
    name: "Sun",
    category: "G-Type Star",
    summary: "4K NASA SDO photosphere · Subtle convective plasma · Animated corona",
    accentColor: "#fbbf24",
    orbitColor: [1.0, 0.72, 0.25, 0.0],
    parentId: null,
    orbitRadius: 0,
    orbitInclinationDeg: 0,
    orbitAscNodeDeg: 0,
    initialOrbitRad: 0,
    orbitalAngularSpeed: 0,
    radius: 3.75,
    shaderBodyRatio: 0.68,
    axialTiltDeg: 7.25,
    spinDurationSec: 85,
    focusDistance: 13.5,
    minZoomDistance: 7.4,
  },
  {
    id: "mercury",
    name: "Mercury",
    category: "Terrestrial",
    summary: "NASA MESSENGER geology · Dark LRM & Caloris plains · Ray craters",
    accentColor: "#cbd5e1",
    orbitColor: [0.68, 0.72, 0.78, 0.28],
    parentId: null,
    orbitRadius: 7.4,
    orbitInclinationDeg: 4.2,
    orbitAscNodeDeg: 28,
    initialOrbitRad: 1.08,
    orbitalAngularSpeed: 0.34,
    radius: 0.56,
    shaderBodyRatio: 0.855,
    axialTiltDeg: 0.03,
    spinDurationSec: 110,
    focusDistance: 2.35,
    minZoomDistance: 1.15,
  },
  {
    id: "venus",
    name: "Venus",
    category: "Terrestrial",
    summary: "Super-rotating golden sulfuric-acid clouds · Retrograde spin",
    accentColor: "#f59e0b",
    orbitColor: [0.95, 0.74, 0.36, 0.28],
    parentId: null,
    orbitRadius: 10.6,
    orbitInclinationDeg: 2.4,
    orbitAscNodeDeg: 76,
    initialOrbitRad: 2.42,
    orbitalAngularSpeed: 0.22,
    radius: 0.86,
    shaderBodyRatio: 0.855,
    axialTiltDeg: 2.64,
    spinDurationSec: -115,
    focusDistance: 3.4,
    minZoomDistance: 1.72,
  },
  {
    id: "earth",
    name: "Earth",
    category: "Terrestrial",
    summary: "4K Blue Marble · Cloud parallax & ocean glint · Black Marble night lights",
    accentColor: "#38bdf8",
    orbitColor: [0.28, 0.72, 0.98, 0.36],
    parentId: null,
    orbitRadius: 14.4,
    orbitInclinationDeg: 0.0,
    orbitAscNodeDeg: 0,
    initialOrbitRad: -0.92,
    orbitalAngularSpeed: 0.145,
    radius: 0.98,
    shaderBodyRatio: 0.855,
    axialTiltDeg: 23.44,
    spinDurationSec: 64,
    focusDistance: 3.85,
    minZoomDistance: 1.92,
  },
  {
    id: "moon",
    name: "Moon",
    category: "Natural Satellite",
    summary: "NASA LRO 4K global mosaic · Crater relief · Cool Earthshine",
    accentColor: "#e2e8f0",
    orbitColor: [0.76, 0.84, 0.94, 0.34],
    parentId: "earth",
    orbitRadius: 2.15,
    orbitInclinationDeg: 5.14,
    orbitAscNodeDeg: 40,
    initialOrbitRad: 0.65,
    orbitalAngularSpeed: 1.25,
    radius: 0.3,
    shaderBodyRatio: 0.855,
    axialTiltDeg: 6.68,
    spinDurationSec: 96,
    focusDistance: 1.38,
    minZoomDistance: 0.68,
  },
  {
    id: "mars",
    name: "Mars",
    category: "Terrestrial",
    summary: "Seamless 4K MGS/Viking mosaic · Olympus Mons relief · CO₂ polar caps",
    accentColor: "#fb7185",
    orbitColor: [0.94, 0.48, 0.38, 0.30],
    parentId: null,
    orbitRadius: 18.8,
    orbitInclinationDeg: 1.85,
    orbitAscNodeDeg: 49,
    initialOrbitRad: -2.25,
    orbitalAngularSpeed: 0.105,
    radius: 0.72,
    shaderBodyRatio: 0.855,
    axialTiltDeg: 25.19,
    spinDurationSec: 72,
    focusDistance: 2.9,
    minZoomDistance: 1.45,
  },
  {
    id: "jupiter",
    name: "Jupiter",
    category: "Gas Giant",
    summary: "True-latitude 4K Cassini + Juno poles · Great Red Spot · Oblate 0.935",
    accentColor: "#fdba74",
    orbitColor: [0.92, 0.69, 0.48, 0.28],
    parentId: null,
    orbitRadius: 25.6,
    orbitInclinationDeg: 1.3,
    orbitAscNodeDeg: 100,
    initialOrbitRad: 2.12,
    orbitalAngularSpeed: 0.062,
    radius: 2.25,
    shaderBodyRatio: 0.855,
    axialTiltDeg: 3.13,
    spinDurationSec: 46,
    focusDistance: 8.2,
    minZoomDistance: 4.3,
  },
  {
    id: "saturn",
    name: "Saturn",
    category: "Ringed Giant",
    summary: "Cassini bands, GWS & Polar Hexagon · Anti-aliased D/C/B/A/F rings",
    accentColor: "#fde68a",
    orbitColor: [0.95, 0.84, 0.54, 0.32],
    parentId: null,
    orbitRadius: 34.4,
    orbitInclinationDeg: 2.49,
    orbitAscNodeDeg: 113,
    initialOrbitRad: -0.32,
    orbitalAngularSpeed: 0.044,
    radius: 1.92,
    shaderBodyRatio: 0.415,
    axialTiltDeg: 26.73,
    spinDurationSec: 42,
    focusDistance: 11.4,
    minZoomDistance: 5.2,
  },
  {
    id: "uranus",
    name: "Uranus",
    category: "Ice Giant",
    summary: "97.77° sideways tilt · JWST polar cap & methane storms · 13 rings",
    accentColor: "#67e8f9",
    orbitColor: [0.46, 0.88, 0.94, 0.30],
    parentId: null,
    orbitRadius: 43.0,
    orbitInclinationDeg: 0.77,
    orbitAscNodeDeg: 74,
    initialOrbitRad: 0.72,
    orbitalAngularSpeed: 0.031,
    radius: 1.34,
    shaderBodyRatio: 0.45,
    axialTiltDeg: 97.77,
    spinDurationSec: 46,
    focusDistance: 7.4,
    minZoomDistance: 3.5,
  },
  {
    id: "neptune",
    name: "Neptune",
    category: "Ice Giant",
    summary: "2024 calibrated cerulean · Great Dark Spot & Scooter · Methane cirrus",
    accentColor: "#60a5fa",
    orbitColor: [0.36, 0.62, 0.98, 0.30],
    parentId: null,
    orbitRadius: 50.6,
    orbitInclinationDeg: 1.77,
    orbitAscNodeDeg: 131,
    initialOrbitRad: -1.78,
    orbitalAngularSpeed: 0.023,
    radius: 1.28,
    shaderBodyRatio: 0.855,
    axialTiltDeg: 28.32,
    spinDurationSec: 52,
    focusDistance: 4.9,
    minZoomDistance: 2.5,
  },
];

const BODY_MAP = new Map<SolarSystemBodyId, SolarSystemBodyDef>(
  SOLAR_SYSTEM_BODIES.map((body) => [body.id, body]),
);

export function getSolarSystemBody(id: SolarSystemBodyId): SolarSystemBodyDef {
  return BODY_MAP.get(id) ?? SOLAR_SYSTEM_BODIES[0];
}

export function clampCameraPitch(pitchRad: number): number {
  return Math.max(
    -MAX_CAMERA_PITCH_RAD,
    Math.min(MAX_CAMERA_PITCH_RAD, pitchRad),
  );
}

export function dot3(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

export function normalize3(v: Vec3): Vec3 {
  const len = Math.hypot(v[0], v[1], v[2]);
  if (len < 1e-6) return [0, 0, 1];
  return [v[0] / len, v[1] / len, v[2] / len];
}

/**
 * Evaluates a point on an inclined circular orbit around `center` at orbital angle `angleRad`.
 */
export function computeOrbitPoint(
  radius: number,
  inclinationDeg: number,
  ascNodeDeg: number,
  angleRad: number,
  center: Vec3,
): Vec3 {
  if (radius <= 0) return center;
  const inc = inclinationDeg * DEG_TO_RAD;
  const asc = ascNodeDeg * DEG_TO_RAD;

  // Local orbital plane: counter-clockwise prograde when viewed from +Y
  const lx = Math.cos(angleRad) * radius;
  const lz = -Math.sin(angleRad) * radius;

  // Tilt orbital plane around X by inclination
  const yInc = -lz * Math.sin(inc);
  const zInc = lz * Math.cos(inc);

  // Rotate ascending node around Y
  const cosA = Math.cos(asc);
  const sinA = Math.sin(asc);
  const wx = lx * cosA + zInc * sinA;
  const wz = -lx * sinA + zInc * cosA;

  return [center[0] + wx, center[1] + yInc, center[2] + wz];
}

/**
 * Computes heliocentric (and Earth-centric for Moon) 3D positions at `simTimeSec`.
 */
export function computeSolarSystemPositions(
  simTimeSec: number,
): Map<SolarSystemBodyId, Vec3> {
  const positions = new Map<SolarSystemBodyId, Vec3>();
  const origin: Vec3 = [0, 0, 0];

  for (const body of SOLAR_SYSTEM_BODIES) {
    if (body.parentId !== null) continue;
    const angle = body.initialOrbitRad + simTimeSec * body.orbitalAngularSpeed;
    positions.set(
      body.id,
      computeOrbitPoint(
        body.orbitRadius,
        body.orbitInclinationDeg,
        body.orbitAscNodeDeg,
        angle,
        origin,
      ),
    );
  }

  for (const body of SOLAR_SYSTEM_BODIES) {
    if (body.parentId === null) continue;
    const parentPos = positions.get(body.parentId) ?? origin;
    const angle = body.initialOrbitRad + simTimeSec * body.orbitalAngularSpeed;
    positions.set(
      body.id,
      computeOrbitPoint(
        body.orbitRadius,
        body.orbitInclinationDeg,
        body.orbitAscNodeDeg,
        angle,
        parentPos,
      ),
    );
  }

  return positions;
}

/**
 * Builds a closed polyline vertex buffer (XYZ triplets) for an orbital path.
 */
export function computeOrbitRingVertices(
  body: SolarSystemBodyDef,
  center: Vec3,
  segments = 144,
): Float32Array {
  const verts = new Float32Array(segments * 3);
  for (let i = 0; i < segments; i += 1) {
    const angle = (i / segments) * TWO_PI;
    const pt = computeOrbitPoint(
      body.orbitRadius,
      body.orbitInclinationDeg,
      body.orbitAscNodeDeg,
      angle,
      center,
    );
    verts[i * 3] = pt[0];
    verts[i * 3 + 1] = pt[1];
    verts[i * 3 + 2] = pt[2];
  }
  return verts;
}

/**
 * Builds a right-handed spherical orbit camera basis looking at `target`.
 */
export function computeCameraState(
  target: Vec3,
  yawRad: number,
  pitchRad: number,
  distance: number,
): SolarCameraState {
  const clampedPitch = clampCameraPitch(pitchRad);
  const cosP = Math.cos(clampedPitch);
  const sinP = Math.sin(clampedPitch);
  const sinY = Math.sin(yawRad);
  const cosY = Math.cos(yawRad);

  const back: Vec3 = [sinY * cosP, sinP, cosY * cosP];
  const right: Vec3 = [cosY, 0, -sinY];
  const up: Vec3 = [-sinY * sinP, cosP, -cosY * sinP];
  const position: Vec3 = [
    target[0] + back[0] * distance,
    target[1] + back[1] * distance,
    target[2] + back[2] * distance,
  ];

  return {
    target,
    position,
    right,
    up,
    back,
    yawRad,
    pitchRad: clampedPitch,
    distance,
    fovTanHalf: SOLAR_FOV_TAN_HALF,
  };
}

/**
 * Projects a 3D world coordinate into clip space and viewport CSS pixels.
 */
export function projectWorldToScreen(
  worldPos: Vec3,
  camera: SolarCameraState,
  aspect: number,
  viewportWidth: number,
  viewportHeight: number,
): ProjectedPoint {
  const rel: Vec3 = [
    worldPos[0] - camera.position[0],
    worldPos[1] - camera.position[1],
    worldPos[2] - camera.position[2],
  ];
  const vx = dot3(rel, camera.right);
  const vy = dot3(rel, camera.up);
  const vz = dot3(rel, camera.back);
  const depth = -vz;

  if (depth <= 0.05) {
    return {
      clipX: 0,
      clipY: 0,
      screenX: -9999,
      screenY: -9999,
      depth,
      pxPerUnit: 0,
      inFront: false,
    };
  }

  const f = 1 / camera.fovTanHalf;
  const clipX = (vx * f) / (aspect * depth);
  const clipY = (vy * f) / depth;
  const screenX = (clipX * 0.5 + 0.5) * viewportWidth;
  const screenY = (0.5 - clipY * 0.5) * viewportHeight;
  const pxPerUnit = (viewportHeight * 0.5 * f) / depth;

  return {
    clipX,
    clipY,
    screenX,
    screenY,
    depth,
    pxPerUnit,
    inFront: true,
  };
}

/**
 * Computes pixel-square screen-space billboard quad bounds for a celestial body,
 * accounting for perspective angular size and the shader's inner sphere ratio.
 */
export function computeBodyQuadBounds(
  worldPos: Vec3,
  body: SolarSystemBodyDef,
  camera: SolarCameraState,
  aspect: number,
  viewportWidth: number,
  viewportHeight: number,
): BodyQuadProjection | null {
  const proj = projectWorldToScreen(
    worldPos,
    camera,
    aspect,
    viewportWidth,
    viewportHeight,
  );
  if (!proj.inFront) return null;

  const dist = Math.hypot(
    worldPos[0] - camera.position[0],
    worldPos[1] - camera.position[1],
    worldPos[2] - camera.position[2],
  );
  const r = body.radius;
  if (dist <= r * 1.05) return null;

  const f = 1 / camera.fovTanHalf;
  const angularHalfTan = (r / Math.sqrt(Math.max(dist * dist - r * r, 0.001))) * f;
  const bodyRadiusPx = angularHalfTan * viewportHeight * 0.5;
  const halfClipH = angularHalfTan / body.shaderBodyRatio;
  const halfClipW = halfClipH / Math.max(aspect, 0.1);
  const quadPx = Math.max(2, halfClipH * viewportHeight);

  // Frustum cull completely off-screen quads
  if (
    proj.clipX + halfClipW < -1.15 ||
    proj.clipX - halfClipW > 1.15 ||
    proj.clipY + halfClipH < -1.15 ||
    proj.clipY - halfClipH > 1.15
  ) {
    return null;
  }

  return {
    body,
    worldPos,
    clipX: proj.clipX,
    clipY: proj.clipY,
    halfClipW,
    halfClipH,
    screenX: proj.screenX,
    screenY: proj.screenY,
    bodyRadiusPx,
    quadPx,
    depth: proj.depth,
  };
}

/**
 * Converts a planet's world-space axial tilt and spin angle into the camera-space
 * (axialTiltRad, pitchRad, rotationRad) uniforms expected by Earth & Celestial shaders,
 * so orbiting the camera 360° around a planet stays anchored to its true 3D poles & longitudes.
 */
export function computeCameraSpaceOrientation(
  axialTiltRad: number,
  spinRad: number,
  camera: SolarCameraState,
): CameraSpaceOrientation {
  const sinTilt = Math.sin(axialTiltRad);
  const cosTilt = Math.cos(axialTiltRad);
  const sinSpin = Math.sin(spinRad);
  const cosSpin = Math.cos(spinRad);

  const poleWorld: Vec3 = [sinTilt, cosTilt, 0];
  const meridianWorld: Vec3 = [cosTilt * sinSpin, -sinTilt * sinSpin, cosSpin];

  const poleCamX = dot3(poleWorld, camera.right);
  const poleCamY = dot3(poleWorld, camera.up);
  const poleCamZ = dot3(poleWorld, camera.back);

  const viewPitchRad = Math.asin(Math.max(-0.999, Math.min(0.999, poleCamZ)));
  const xyLen = Math.hypot(poleCamX, poleCamY);
  const viewAxialTiltRad =
    xyLen > 1e-5 ? Math.atan2(poleCamX, poleCamY) : 0;

  const merCamX = dot3(meridianWorld, camera.right);
  const merCamY = dot3(meridianWorld, camera.up);
  const merCamZ = dot3(meridianWorld, camera.back);

  // Apply viewToPlanet = rotX(viewPitchRad) * rotZ(-viewAxialTiltRad)
  const cosA = Math.cos(viewAxialTiltRad);
  const sinA = Math.sin(viewAxialTiltRad);
  const rx = cosA * merCamX - sinA * merCamY;
  const ry = sinA * merCamX + cosA * merCamY;
  const rz = merCamZ;

  const cosP = Math.cos(viewPitchRad);
  const sinP = Math.sin(viewPitchRad);
  const mLocalX = rx;
  const mLocalZ = -sinP * ry + cosP * rz;

  const viewRotationRad = Math.atan2(mLocalX, mLocalZ);

  return {
    axialTiltRad: viewAxialTiltRad,
    pitchRad: viewPitchRad,
    rotationRad: viewRotationRad,
  };
}

/**
 * Computes the normalized view-space vector pointing from `bodyPos` toward the Sun.
 */
export function computeCameraSpaceSunDirection(
  bodyPos: Vec3,
  sunPos: Vec3,
  camera: SolarCameraState,
): readonly [number, number, number] {
  const toSun = normalize3([
    sunPos[0] - bodyPos[0],
    sunPos[1] - bodyPos[1],
    sunPos[2] - bodyPos[2],
  ]);
  return [
    dot3(toSun, camera.right),
    dot3(toSun, camera.up),
    dot3(toSun, camera.back),
  ];
}
