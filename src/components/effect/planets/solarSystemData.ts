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
export const SECONDS_PER_DAY = 86400;
export const EARTH_SOLAR_DAY_SEC = 86400;
export const EARTH_SIDEREAL_DAY_SEC = 86164.0905;
/** J2000.0 astronomical epoch: 2000-01-01T12:00:00.000Z */
export const J2000_EPOCH_MS = Date.UTC(2000, 0, 1, 12, 0, 0);

export const SOLAR_FOV_RAD = 44 * DEG_TO_RAD;
export const SOLAR_FOV_TAN_HALF = Math.tan(SOLAR_FOV_RAD * 0.5);

export const OVERVIEW_YAW_RAD = -0.34;
export const OVERVIEW_PITCH_RAD = 0.44;
export const OVERVIEW_DISTANCE = 108;
export const MIN_OVERVIEW_DISTANCE = 9;
export const MAX_CAMERA_DISTANCE = 195;
export const MAX_CAMERA_PITCH_RAD = 1.44;

/**
 * Active WebGL Solar System bodies using genuine NASA/JPL J2000.0 mean orbital longitudes,
 * real sidereal orbital angular velocities (rad/s at 1x real time), and real sidereal
 * self-rotation periods (seconds). EarthSvg is excluded from this 3D group while remaining
 * active in src/components/effect/planets/.
 */
export const SOLAR_SYSTEM_BODIES: readonly SolarSystemBodyDef[] = [
  {
    id: "sun",
    name: "Sun",
    category: "G-Type Star",
    summary: "4K NASA SDO photosphere · 25.38d real rotation · Animated corona",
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
    spinDurationSec: 25.38 * SECONDS_PER_DAY,
    focusDistance: 13.5,
    minZoomDistance: 7.4,
  },
  {
    id: "mercury",
    name: "Mercury",
    category: "Terrestrial",
    summary: "NASA MESSENGER geology · 87.97d orbit · 58.65d real rotation",
    accentColor: "#cbd5e1",
    orbitColor: [0.68, 0.72, 0.78, 0.28],
    parentId: null,
    orbitRadius: 7.4,
    orbitInclinationDeg: 7.005,
    orbitAscNodeDeg: 48.332,
    initialOrbitRad: 252.251 * DEG_TO_RAD,
    orbitalAngularSpeed: TWO_PI / (87.9691 * SECONDS_PER_DAY),
    radius: 0.56,
    shaderBodyRatio: 0.855,
    axialTiltDeg: 0.034,
    spinDurationSec: 58.6462 * SECONDS_PER_DAY,
    focusDistance: 2.35,
    minZoomDistance: 1.15,
  },
  {
    id: "venus",
    name: "Venus",
    category: "Terrestrial",
    summary: "Sulfuric cloud deck · 224.70d orbit · -243.03d retrograde spin",
    accentColor: "#f59e0b",
    orbitColor: [0.95, 0.74, 0.36, 0.28],
    parentId: null,
    orbitRadius: 10.6,
    orbitInclinationDeg: 3.395,
    orbitAscNodeDeg: 76.681,
    initialOrbitRad: 181.98 * DEG_TO_RAD,
    orbitalAngularSpeed: TWO_PI / (224.7008 * SECONDS_PER_DAY),
    radius: 0.86,
    shaderBodyRatio: 0.855,
    axialTiltDeg: 2.64,
    spinDurationSec: -243.025 * SECONDS_PER_DAY,
    focusDistance: 3.4,
    minZoomDistance: 1.72,
  },
  {
    id: "earth",
    name: "Earth",
    category: "Terrestrial",
    summary: "Real-time UTC rotation & 365.26d orbit · Live day/night terminator",
    accentColor: "#38bdf8",
    orbitColor: [0.28, 0.72, 0.98, 0.36],
    parentId: null,
    orbitRadius: 14.4,
    orbitInclinationDeg: 0.0,
    orbitAscNodeDeg: 0,
    initialOrbitRad: 100.464 * DEG_TO_RAD,
    orbitalAngularSpeed: TWO_PI / (365.256363 * SECONDS_PER_DAY),
    radius: 0.98,
    shaderBodyRatio: 0.855,
    axialTiltDeg: 23.439,
    spinDurationSec: EARTH_SIDEREAL_DAY_SEC,
    focusDistance: 3.85,
    minZoomDistance: 1.92,
  },
  {
    id: "moon",
    name: "Moon",
    category: "Natural Satellite",
    summary: "NASA LRO 4K mosaic · 27.32d tidally locked orbit · True lunar phase",
    accentColor: "#e2e8f0",
    orbitColor: [0.76, 0.84, 0.94, 0.34],
    parentId: "earth",
    orbitRadius: 2.15,
    orbitInclinationDeg: 5.145,
    orbitAscNodeDeg: 125.045,
    initialOrbitRad: 218.3164 * DEG_TO_RAD,
    orbitalAngularSpeed: TWO_PI / (27.32166155 * SECONDS_PER_DAY),
    radius: 0.3,
    shaderBodyRatio: 0.855,
    axialTiltDeg: 1.542,
    spinDurationSec: 27.32166155 * SECONDS_PER_DAY,
    focusDistance: 1.38,
    minZoomDistance: 0.68,
  },
  {
    id: "mars",
    name: "Mars",
    category: "Terrestrial",
    summary: "Seamless 4K MGS/Viking mosaic · 686.98d orbit · 24h 37m real rotation",
    accentColor: "#fb7185",
    orbitColor: [0.94, 0.48, 0.38, 0.3],
    parentId: null,
    orbitRadius: 18.8,
    orbitInclinationDeg: 1.851,
    orbitAscNodeDeg: 49.579,
    initialOrbitRad: 355.453 * DEG_TO_RAD,
    orbitalAngularSpeed: TWO_PI / (686.9796 * SECONDS_PER_DAY),
    radius: 0.72,
    shaderBodyRatio: 0.855,
    axialTiltDeg: 25.19,
    spinDurationSec: 88642.66,
    focusDistance: 2.9,
    minZoomDistance: 1.45,
  },
  {
    id: "jupiter",
    name: "Jupiter",
    category: "Gas Giant",
    summary: "4K Cassini + Juno poles · 11.86y orbit · 9h 55m real rotation",
    accentColor: "#fdba74",
    orbitColor: [0.92, 0.69, 0.48, 0.28],
    parentId: null,
    orbitRadius: 25.6,
    orbitInclinationDeg: 1.305,
    orbitAscNodeDeg: 100.556,
    initialOrbitRad: 34.404 * DEG_TO_RAD,
    orbitalAngularSpeed: TWO_PI / (4332.589 * SECONDS_PER_DAY),
    radius: 2.25,
    shaderBodyRatio: 0.855,
    axialTiltDeg: 3.13,
    spinDurationSec: 35730,
    focusDistance: 8.2,
    minZoomDistance: 4.3,
  },
  {
    id: "saturn",
    name: "Saturn",
    category: "Ringed Giant",
    summary: "Cassini bands, Polar Hexagon & rings · 29.46y orbit · 10h 33m spin",
    accentColor: "#fde68a",
    orbitColor: [0.95, 0.84, 0.54, 0.32],
    parentId: null,
    orbitRadius: 34.4,
    orbitInclinationDeg: 2.484,
    orbitAscNodeDeg: 113.715,
    initialOrbitRad: 49.944 * DEG_TO_RAD,
    orbitalAngularSpeed: TWO_PI / (10759.22 * SECONDS_PER_DAY),
    radius: 1.92,
    shaderBodyRatio: 0.415,
    axialTiltDeg: 26.73,
    spinDurationSec: 38018,
    focusDistance: 11.4,
    minZoomDistance: 5.2,
  },
  {
    id: "uranus",
    name: "Uranus",
    category: "Ice Giant",
    summary: "97.77° sideways tilt · JWST 13 rings · 84.02y orbit · 17h 14m retrograde",
    accentColor: "#67e8f9",
    orbitColor: [0.46, 0.88, 0.94, 0.3],
    parentId: null,
    orbitRadius: 43.0,
    orbitInclinationDeg: 0.77,
    orbitAscNodeDeg: 74.23,
    initialOrbitRad: 313.232 * DEG_TO_RAD,
    orbitalAngularSpeed: TWO_PI / (30688.5 * SECONDS_PER_DAY),
    radius: 1.34,
    shaderBodyRatio: 0.45,
    axialTiltDeg: 97.77,
    // Positive spin around IAU 97.77° inverted north pole yields true retrograde rotation relative to the ecliptic
    spinDurationSec: 62064,
    focusDistance: 7.4,
    minZoomDistance: 3.5,
  },
  {
    id: "neptune",
    name: "Neptune",
    category: "Ice Giant",
    summary: "Deep cerulean · Great Dark Spot · 164.79y orbit · 16h 6m real spin",
    accentColor: "#60a5fa",
    orbitColor: [0.36, 0.62, 0.98, 0.3],
    parentId: null,
    orbitRadius: 50.6,
    orbitInclinationDeg: 1.769,
    orbitAscNodeDeg: 131.722,
    initialOrbitRad: 304.88 * DEG_TO_RAD,
    orbitalAngularSpeed: TWO_PI / (60182 * SECONDS_PER_DAY),
    radius: 1.28,
    shaderBodyRatio: 0.855,
    axialTiltDeg: 28.32,
    spinDurationSec: 57996,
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

function wrapDegrees180(deg: number): number {
  const wrapped = ((((deg + 180) % 360) + 360) % 360) - 180;
  return wrapped;
}

/**
 * Returns the real-world geographic East longitude (degrees in [-180, 180]) directly
 * beneath the Sun (Solar Noon) for a given UTC timestamp.
 * Example: 12:00 UTC -> 0° (London), 05:00 UTC -> +105°E (Cambodia).
 */
export function computeSubSolarLongitudeDeg(epochMs: number): number {
  const msInDay =
    ((epochMs % (SECONDS_PER_DAY * 1000)) + SECONDS_PER_DAY * 1000) %
    (SECONDS_PER_DAY * 1000);
  const utcHours = msInDay / 3600000;
  return wrapDegrees180((12 - utcHours) * 15);
}

/**
 * Returns Earth's real-world solar declination (sub-solar latitude in degrees,
 * approx -23.44° at Dec solstice to +23.44° at Jun solstice) for a UTC timestamp.
 */
export function computeSolarDeclinationDeg(epochMs: number): number {
  const j2000Days = (epochMs - J2000_EPOCH_MS) / (SECONDS_PER_DAY * 1000);
  const meanSunLonDeg = 280.46 + 0.9856474 * j2000Days;
  const meanAnomalyRad = (357.528 + 0.9856003 * j2000Days) * DEG_TO_RAD;
  const eclipticLonRad =
    (meanSunLonDeg +
      1.915 * Math.sin(meanAnomalyRad) +
      0.02 * Math.sin(2 * meanAnomalyRad)) *
    DEG_TO_RAD;
  const obliquityRad = 23.439 * DEG_TO_RAD;
  return Math.asin(Math.sin(obliquityRad) * Math.sin(eclipticLonRad)) / DEG_TO_RAD;
}

export interface RealTimeEarthView {
  subSolarLonDeg: number;
  solarDeclinationDeg: number;
  initialLongitudeDeg: number;
  sunDirection: readonly [number, number, number];
}

/**
 * Computes exact initial longitude and view-space sunlight direction for standalone
 * `<Earth realTimeUtc />` so the lit day hemisphere, dark night hemisphere, city lights,
 * and seasonal tilt match real-world Earth at the given UTC timestamp.
 */
export function computeRealTimeEarthView(
  epochMs: number,
  axialTiltDeg = 23.44,
  viewerPitchDeg = 10,
): RealTimeEarthView {
  const subSolarLonDeg = computeSubSolarLongitudeDeg(epochMs);
  const solarDeclinationDeg = computeSolarDeclinationDeg(epochMs);
  // Frame the evening terminator (~48 deg east of Solar Noon) so both sunlit day and glowing night show clearly
  const initialLongitudeDeg = wrapDegrees180(subSolarLonDeg + 48);

  const deltaLonRad = (subSolarLonDeg - initialLongitudeDeg) * DEG_TO_RAD;
  const decRad = solarDeclinationDeg * DEG_TO_RAD;
  const cosDec = Math.cos(decRad);
  const sunLocal: Vec3 = [
    cosDec * Math.sin(deltaLonRad),
    Math.sin(decRad),
    cosDec * Math.cos(deltaLonRad),
  ];

  // Transform sunLocal into camera view space using planetToView = rotZ(axialTilt) * rotX(-viewerPitch)
  const pitchRad = viewerPitchDeg * DEG_TO_RAD;
  const cosP = Math.cos(-pitchRad);
  const sinP = Math.sin(-pitchRad);
  const rx = sunLocal[0];
  const ry = cosP * sunLocal[1] + sinP * sunLocal[2];
  const rz = -sinP * sunLocal[1] + cosP * sunLocal[2];

  const tiltRad = axialTiltDeg * DEG_TO_RAD;
  const cosT = Math.cos(tiltRad);
  const sinT = Math.sin(tiltRad);
  const vx = cosT * rx + sinT * ry;
  const vy = -sinT * rx + cosT * ry;
  const vz = rz;

  return {
    subSolarLonDeg,
    solarDeclinationDeg,
    initialLongitudeDeg,
    sunDirection: normalize3([vx, vy, vz]),
  };
}

/**
 * Formats a UTC epoch timestamp cleanly as `YYYY-MM-DD HH:MM UTC`.
 */
export function formatUtcTimestamp(epochMs: number): string {
  const d = new Date(epochMs);
  const pad2 = (n: number) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())} ${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())} UTC`;
}

/**
 * Returns the Moon's live ecliptic ascending node longitude in degrees, accounting
 * for its 18.613-year westward nodal regression (NASA/JPL J2000.0).
 */
export function computeMoonAscNodeDeg(j2000ElapsedSec: number): number {
  const j2000Days = j2000ElapsedSec / SECONDS_PER_DAY;
  const rawDeg = 125.04452 - 0.05295377 * j2000Days;
  return ((rawDeg % 360) + 360) % 360;
}

/**
 * Evaluates a point on an inclined circular orbit around `center` at true ecliptic
 * longitude `angleRad` (measured counter-clockwise from Vernal Equinox +X).
 * Uses argument of latitude `u = angleRad - ascNode` so ascending node `Ω` is never
 * double-counted.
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
  const argLat = angleRad - asc;

  // Local orbital plane measured from ascending node: counter-clockwise prograde from +Y
  const lx = Math.cos(argLat) * radius;
  const lz = -Math.sin(argLat) * radius;

  // Tilt orbital plane around node line by inclination
  const yInc = -lz * Math.sin(inc);
  const zInc = lz * Math.cos(inc);

  // Rotate ascending node to ecliptic longitude Ω around +Y
  const cosA = Math.cos(asc);
  const sinA = Math.sin(asc);
  const wx = lx * cosA + zInc * sinA;
  const wz = -lx * sinA + zInc * cosA;

  return [center[0] + wx, center[1] + yInc, center[2] + wz];
}

/**
 * Computes heliocentric (and Earth-centric for Moon) 3D positions at `j2000ElapsedSec`
 * (seconds since J2000.0, i.e., `(epochMs - J2000_EPOCH_MS) / 1000`).
 */
export function computeSolarSystemPositions(
  j2000ElapsedSec: number,
): Map<SolarSystemBodyId, Vec3> {
  const positions = new Map<SolarSystemBodyId, Vec3>();
  const origin: Vec3 = [0, 0, 0];

  for (const body of SOLAR_SYSTEM_BODIES) {
    if (body.parentId !== null) continue;
    const angle =
      body.initialOrbitRad + j2000ElapsedSec * body.orbitalAngularSpeed;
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
    const angle =
      body.initialOrbitRad + j2000ElapsedSec * body.orbitalAngularSpeed;
    const ascNodeDeg =
      body.id === "moon"
        ? computeMoonAscNodeDeg(j2000ElapsedSec)
        : body.orbitAscNodeDeg;
    positions.set(
      body.id,
      computeOrbitPoint(
        body.orbitRadius,
        body.orbitInclinationDeg,
        ascNodeDeg,
        angle,
        parentPos,
      ),
    );
  }

  return positions;
}

/**
 * Computes a tidally locked satellite's camera-space orientation (e.g., Earth's Moon)
 * so its Near Side Prime Meridian (0° longitude) always faces its parent planet's center.
 */
export function computeTidallyLockedOrientation(
  bodyPos: Vec3,
  parentPos: Vec3,
  axialTiltRad: number,
  camera: SolarCameraState,
): CameraSpaceOrientation {
  const sinTilt = Math.sin(axialTiltRad);
  const cosTilt = Math.cos(axialTiltRad);
  const poleWorld: Vec3 = [0, cosTilt, -sinTilt];

  const toParent = normalize3([
    parentPos[0] - bodyPos[0],
    parentPos[1] - bodyPos[1],
    parentPos[2] - bodyPos[2],
  ]);
  const proj = dot3(toParent, poleWorld);
  const meridianWorld = normalize3([
    toParent[0] - poleWorld[0] * proj,
    toParent[1] - poleWorld[1] * proj,
    toParent[2] - poleWorld[2] * proj,
  ]);

  const poleCamX = dot3(poleWorld, camera.right);
  const poleCamY = dot3(poleWorld, camera.up);
  const poleCamZ = dot3(poleWorld, camera.back);

  const viewPitchRad = Math.asin(Math.max(-0.999, Math.min(0.999, poleCamZ)));
  const xyLen = Math.hypot(poleCamX, poleCamY);
  const viewAxialTiltRad = xyLen > 1e-5 ? Math.atan2(poleCamX, poleCamY) : 0;

  const merCamX = dot3(meridianWorld, camera.right);
  const merCamY = dot3(meridianWorld, camera.up);
  const merCamZ = dot3(meridianWorld, camera.back);

  const cosA = Math.cos(viewAxialTiltRad);
  const sinA = Math.sin(viewAxialTiltRad);
  const rx = cosA * merCamX - sinA * merCamY;
  const ry = sinA * merCamX + cosA * merCamY;
  const rz = merCamZ;

  const cosP = Math.cos(viewPitchRad);
  const sinP = Math.sin(viewPitchRad);
  const mLocalX = rx;
  const mLocalZ = -sinP * ry + cosP * rz;

  return {
    axialTiltRad: viewAxialTiltRad,
    pitchRad: viewPitchRad,
    rotationRad: Math.atan2(mLocalX, mLocalZ),
  };
}

/**
 * Computes Earth's exact real-time UTC orientation in the 3D Solar System so that:
 * - Earth's north pole leans toward -Z (December solstice Southern Summer, June solstice Northern Summer),
 * - The exact real-time sub-solar longitude faces directly toward the central Sun!
 */
export function computeEarthSolarSystemOrientation(
  earthPos: Vec3,
  sunPos: Vec3,
  epochMs: number,
  axialTiltRad: number,
  camera: SolarCameraState,
  extraCloudSpinRad = 0,
): CameraSpaceOrientation {
  const sinTilt = Math.sin(axialTiltRad);
  const cosTilt = Math.cos(axialTiltRad);

  // Orthonormal right-handed Earth frame aligned with real ecliptic solstices
  const poleWorld: Vec3 = [0, cosTilt, -sinTilt];
  const eqXWorld: Vec3 = [1, 0, 0];
  const eqZWorld: Vec3 = [0, sinTilt, cosTilt];

  const toSun = normalize3([
    sunPos[0] - earthPos[0],
    sunPos[1] - earthPos[1],
    sunPos[2] - earthPos[2],
  ]);
  const sunEqX = dot3(toSun, eqXWorld);
  const sunEqZ = dot3(toSun, eqZWorld);
  const sunAzimuthRad = Math.atan2(sunEqX, sunEqZ);
  const subSolarLonRad = computeSubSolarLongitudeDeg(epochMs) * DEG_TO_RAD;
  const spinRad = sunAzimuthRad - subSolarLonRad + extraCloudSpinRad;

  const sinSpin = Math.sin(spinRad);
  const cosSpin = Math.cos(spinRad);
  const meridianWorld: Vec3 = [
    eqXWorld[0] * sinSpin + eqZWorld[0] * cosSpin,
    eqXWorld[1] * sinSpin + eqZWorld[1] * cosSpin,
    eqXWorld[2] * sinSpin + eqZWorld[2] * cosSpin,
  ];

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

  const cosA = Math.cos(viewAxialTiltRad);
  const sinA = Math.sin(viewAxialTiltRad);
  const rx = cosA * merCamX - sinA * merCamY;
  const ry = sinA * merCamX + cosA * merCamY;
  const rz = merCamZ;

  const cosP = Math.cos(viewPitchRad);
  const sinP = Math.sin(viewPitchRad);
  const mLocalX = rx;
  const mLocalZ = -sinP * ry + cosP * rz;

  return {
    axialTiltRad: viewAxialTiltRad,
    pitchRad: viewPitchRad,
    rotationRad: Math.atan2(mLocalX, mLocalZ),
  };
}

/**
 * Builds a closed polyline vertex buffer (XYZ triplets) for an orbital path.
 */
export function computeOrbitRingVertices(
  body: SolarSystemBodyDef,
  center: Vec3,
  segments = 144,
  ascNodeDegOverride?: number,
): Float32Array {
  const verts = new Float32Array(segments * 3);
  const ascNodeDeg = ascNodeDegOverride ?? body.orbitAscNodeDeg;
  for (let i = 0; i < segments; i += 1) {
    const angle = (i / segments) * TWO_PI;
    const pt = computeOrbitPoint(
      body.orbitRadius,
      body.orbitInclinationDeg,
      ascNodeDeg,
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
