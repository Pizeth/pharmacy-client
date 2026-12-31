import {
  createPlaceholderTexture,
  initFullscreenWebGLProgram,
  resizeWebGLCanvas,
  uploadEquirectTexture,
} from "./webglUtils";

export type CelestialBodyKind =
  | "sun"
  | "mercury"
  | "venus"
  | "moon"
  | "mars"
  | "jupiter"
  | "saturn"
  | "uranus"
  | "neptune";

export const PLANET_TEXTURE_URLS = {
  sun: "/static/textures/sun_4k.webp",
  moon: "/static/textures/moon_4k.webp",
  mars: "/static/textures/mars_4k.webp",
  jupiter: "/static/textures/jupiter_4k.webp",
  sphereDisplace: "/static/textures/earth_sphere_displace.svg",
} as const;

export function getBodyKindId(kind: CelestialBodyKind): number {
  switch (kind) {
    case "sun":
      return 0;
    case "moon":
      return 1;
    case "mars":
      return 2;
    case "jupiter":
      return 3;
    case "saturn":
      return 4;
    case "mercury":
      return 5;
    case "venus":
      return 6;
    case "uranus":
      return 7;
    case "neptune":
      return 8;
    default:
      return 0;
  }
}

export interface CelestialRenderParams {
  bodyKind: CelestialBodyKind;
  rotationRad: number;
  timeSec: number;
  axialTiltRad: number;
  pitchRad: number;
  sunDirection: readonly [number, number, number];
  texturesReady: number;
}

const SHARED_SHADER_BODY = `
const float PI = 3.14159265359;
const float TWO_PI = 6.28318530718;

mat3 rotZ(float angle) {
  float c = cos(angle);
  float s = sin(angle);
  return mat3(c, -s, 0.0, s, c, 0.0, 0.0, 0.0, 1.0);
}

mat3 rotX(float angle) {
  float c = cos(angle);
  float s = sin(angle);
  return mat3(1.0, 0.0, 0.0, 0.0, c, -s, 0.0, s, c);
}

// Column-major inverse-Y rotation so rotY(uRotation) * pLocal rotates the front face
// cleanly to the RIGHT (+X) when uRotation increases (matching dirToEquirectUV & pointer drag).
mat3 rotY(float angle) {
  float c = cos(angle);
  float s = sin(angle);
  return mat3(c, 0.0, s, 0.0, 1.0, 0.0, -s, 0.0, c);
}

vec2 dirToEquirectUV(vec3 dir, float lonOffset) {
  float lon = atan(dir.x, dir.z);
  float lat = asin(clamp(dir.y, -1.0, 1.0));
  float u = fract(0.5 + lon / TWO_PI - lonOffset / TWO_PI);
  float v = clamp(0.5 - lat / PI, 0.001, 0.999);
  return vec2(u, v);
}

vec3 acesToneMap(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

float luma(vec3 c) {
  return dot(c, vec3(0.2126, 0.7152, 0.0722));
}

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

vec3 hash33(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}

float noise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
  float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
  float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
  float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
  float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
  float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
  float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
  float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
  float nx00 = mix(n000, n100, f.x);
  float nx10 = mix(n010, n110, f.x);
  float nx01 = mix(n001, n101, f.x);
  float nx11 = mix(n011, n111, f.x);
  float nxy0 = mix(nx00, nx10, f.y);
  float nxy1 = mix(nx01, nx11, f.y);
  return mix(nxy0, nxy1, f.z);
}

float fbm3(vec3 p) {
  float val = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 5; i++) {
    val += amp * noise3(p);
    p = p * 2.03 + vec3(17.1, 31.7, 13.3);
    amp *= 0.5;
  }
  return val;
}

// Animated 3D cellular solar granulation (bright rising plasma cores + dark intergranular lanes)
vec2 solarGranules3(vec3 p, float phase) {
  vec3 cell = floor(p);
  vec3 frac = fract(p);
  float d1 = 8.0;
  float d2 = 8.0;
  for (int z = -1; z <= 1; z++) {
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec3 off = vec3(float(x), float(y), float(z));
        vec3 rnd = hash33(cell + off);
        vec3 center = off + 0.5 + 0.34 * sin(phase + TWO_PI * rnd);
        float d = length(frac - center);
        if (d < d1) {
          d2 = d1;
          d1 = d;
        } else if (d < d2) {
          d2 = d;
        }
      }
    }
  }
  // cellCore high in center of convection cell; lane high along dark boundaries
  float cellCore = 1.0 - smoothstep(0.08, 0.72, d1);
  float lane = 1.0 - smoothstep(0.0, 0.22, d2 - d1);
  return vec2(cellCore, lane);
}

// Irregular, geologically authentic crater field (returns vec3(height, ejectaRays, freshBowlMask))
vec3 mercuryCraterLayer(vec3 p, float scale, float depth, float prob, float rayBoost) {
  vec3 sp = p * scale;
  vec3 cell = floor(sp);
  vec3 frac = fract(sp);
  float heightSum = 0.0;
  float rays = 0.0;
  float freshMask = 0.0;

  for (int z = -1; z <= 1; z++) {
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec3 offset = vec3(float(x), float(y), float(z));
        vec3 cid = cell + offset;
        vec3 rnd = hash33(cid);
        float sel = hash31(cid + vec3(19.3, 7.1, 41.7));
        if (sel > prob) {
          continue;
        }
        vec3 center = offset + 0.14 + rnd * 0.72;
        vec3 delta = frac - center;
        float dist = length(delta);
        float radius = 0.18 + rnd.z * 0.38;
        // Slight organic rim irregularity so craters look eroded rather than machine-cut
        float rimJitter = 1.0 + 0.09 * sin(atan(delta.y, delta.x) * 5.0 + rnd.x * 18.0);
        float u = (dist * rimJitter) / radius;

        if (u < 1.48) {
          float floorFlat = smoothstep(0.18, 0.88, u);
          float centralPeak = (radius > 0.36) ? exp(-pow(u / 0.17, 2.0)) * 0.24 : 0.0;
          float rim = exp(-pow((u - 0.96) / 0.18, 2.0)) * 0.36;
          float terrace = exp(-pow((u - 0.76) / 0.09, 2.0)) * 0.08;
          heightSum += ((floorFlat - 1.0) + centralPeak + rim + terrace) * depth;
          freshMask = max(freshMask, (1.0 - smoothstep(0.6, 1.05, u)) * step(0.72, rnd.y));
        }

        // Jagged bright ray systems around just a few young craters (Kuiper / Debussy style)
        if (rayBoost > 0.01 && rnd.x > 0.84 && u > 0.78 && u < 4.2) {
          float ang = atan(delta.y + delta.z * 0.4, delta.x - delta.z * 0.5);
          float spokeA = pow(max(0.0, 0.5 + 0.5 * sin(ang * (6.0 + floor(rnd.y * 7.0)) + rnd.z * 19.0)), 5.0);
          float spokeB = pow(max(0.0, 0.5 + 0.5 * cos(ang * 13.0 - rnd.x * 11.0)), 7.0);
          float rayFade = exp(-(u - 0.78) * 0.95) * (1.0 - smoothstep(3.0, 4.2, u));
          rays += (spokeA * 0.65 + spokeB * 0.45) * rayFade * rayBoost;
        }
      }
    }
  }
  return vec3(heightSum, clamp(rays, 0.0, 1.0), freshMask);
}

// Shared regional geologic warp for Mercury so albedo and normal-mapped crater relief align
vec3 mercuryWarp(vec3 pRot) {
  return vec3(
    fbm3(pRot * 2.1 + vec3(1.2, 4.5, -2.1)),
    fbm3(pRot * 2.1 + vec3(-3.4, 1.7, 5.2)),
    fbm3(pRot * 2.1 + vec3(2.8, -4.1, 0.9))
  ) - 0.5;
}

// NASA MESSENGER MDIS-inspired Mercury geology: dark LRM, warm tan volcanic plains (Caloris),
// irregular overlapping highlands, and delicate bright ray craters
vec4 mercurySurface(vec3 pRot, vec3 warp) {
  // Regional geologic units (smooth volcanic plains vs dark Low-Reflectance Material vs highlands)
  vec3 pGeo = normalize(pRot + warp * 0.14);

  float geology = fbm3(pGeo * 2.4 + vec3(0.8, -1.2, 2.5));
  float lrmNoise = fbm3(pGeo * 3.8 + vec3(-4.1, 2.3, 1.4));
  float microGrain = fbm3(pRot * 26.0 + warp * 2.0);
  float fineScarp = abs(fbm3(pRot * 9.5 + vec3(7.1, -3.2, 2.6)) - 0.5);

  // Caloris-like large smooth volcanic flood plain basin
  float calorisDist = length(pRot - normalize(vec3(0.42, 0.36, 0.83)));
  float smoothPlain = smoothstep(0.56, 0.24, calorisDist) * 0.85
                    + smoothstep(0.58, 0.78, geology) * 0.45;
  smoothPlain = clamp(smoothPlain, 0.0, 1.0);

  // Suppress crater density over flooded volcanic plains for realistic geological contrast
  float craterDamp = mix(1.0, 0.34, smoothPlain);
  vec3 cBasin = mercuryCraterLayer(pGeo, 2.3, 0.44 * craterDamp, 0.52, 0.85);
  vec3 cMed = mercuryCraterLayer(pGeo + vec3(2.1, -1.9, 3.3), 6.2, 0.24 * craterDamp, 0.64, 0.45);
  vec3 cSmall = mercuryCraterLayer(pRot + vec3(-3.7, 4.1, 1.5), 16.5, 0.11 * mix(1.0, 0.55, smoothPlain), 0.70, 0.0);

  // Caloris basin rim ring & tectonic lobate scarps (rupēs)
  float calorisRim = exp(-pow((calorisDist - 0.42) / 0.055, 2.0)) * 0.18;
  float scarpRidge = (1.0 - smoothstep(0.0, 0.08, fineScarp)) * 0.045;

  float height = geology * 0.22 + microGrain * 0.065 + calorisRim - scarpRidge
               + cBasin.x + cMed.x + cSmall.x;
  float ejecta = clamp((cBasin.y * 0.82 + cMed.y * 0.48) * (0.62 + 0.38 * microGrain), 0.0, 1.0);

  // Authentic MESSENGER true-color + subtle mineralogical contrast (dark graphite-charcoal + warm ochre-taupe)
  vec3 darkLRM = vec3(0.048, 0.052, 0.060);
  vec3 charcoalHighland = vec3(0.115, 0.106, 0.098);
  vec3 warmTaupe = vec3(0.175, 0.154, 0.132);
  vec3 smoothOchrePlain = vec3(0.225, 0.194, 0.156);
  vec3 youngEjecta = vec3(0.44, 0.45, 0.47);

  vec3 col = mix(darkLRM, charcoalHighland, smoothstep(0.24, 0.64, lrmNoise));
  col = mix(col, warmTaupe, smoothstep(0.38, 0.78, geology + microGrain * 0.22));
  col = mix(col, smoothOchrePlain, smoothPlain * 0.72);
  // Darkened impact melt inside deep basins
  col = mix(col, darkLRM * 0.85, clamp(-cBasin.x * 1.15, 0.0, 0.55));
  // Subtle bright inner walls on fresh craters + crisp young ejecta rays
  col = mix(col, youngEjecta * 0.85, cMed.z * 0.28);
  col = mix(col, youngEjecta, ejecta * 0.74);
  col *= (0.86 + 0.28 * microGrain);
  return vec4(col, height);
}

// Lightweight height-only tap for Mercury finite-difference normals (reuses shared warp, skips color & ejecta rays)
float mercuryReliefHeight(vec3 pRot, vec3 warp) {
  vec3 pGeo = normalize(pRot + warp * 0.14);
  float calorisDist = length(pRot - normalize(vec3(0.42, 0.36, 0.83)));
  float smoothPlain = smoothstep(0.56, 0.24, calorisDist) * 0.85;
  float craterDamp = mix(1.0, 0.34, smoothPlain);
  float cBasinH = mercuryCraterLayer(pGeo, 2.3, 0.44 * craterDamp, 0.52, 0.0).x;
  float cMedH = mercuryCraterLayer(pGeo + vec3(2.1, -1.9, 3.3), 6.2, 0.24 * craterDamp, 0.64, 0.0).x;
  float cSmallH = mercuryCraterLayer(pRot + vec3(-3.7, 4.1, 1.5), 16.5, 0.11 * mix(1.0, 0.55, smoothPlain), 0.70, 0.0).x;
  float calorisRim = exp(-pow((calorisDist - 0.42) / 0.055, 2.0)) * 0.18;
  float microGrain = noise3(pRot * 26.0) * 0.065;
  return calorisRim + microGrain + cBasinH + cMedH + cSmallH;
}

// Mariner 10 / Akatsuki super-rotating sulfuric acid clouds for Venus
vec3 venusCloudAlbedo(vec3 pRot, float timeSec) {
  float lat = asin(clamp(pRot.y, -1.0, 1.0));
  float lon = atan(pRot.x, pRot.z);
  float yNorm = lat / (PI * 0.5);

  float drift = timeSec * (0.045 * (1.0 - 0.38 * yNorm * yNorm));
  vec3 q = rotY(drift) * pRot;

  float chevronPhase = lon - drift - abs(yNorm) * 1.75;
  float yWave = 0.5 + 0.5 * cos(chevronPhase * 2.0 + sin(yNorm * 6.0) * 0.45);

  vec3 warp = vec3(
    fbm3(q * 2.8 + vec3(0.0, 1.4, 2.7)),
    fbm3(q * 2.8 + vec3(5.2, -1.3, 0.8)),
    fbm3(q * 2.8 + vec3(-2.4, 3.1, 4.9))
  );
  vec3 stretched = vec3(q.x * 1.5, q.y * 5.2, q.z * 1.5) + (warp - 0.5) * 1.35;
  float swirl = fbm3(stretched * 2.2);
  float fineWisps = fbm3(stretched * 5.6 + warp * 1.4);

  vec3 deepAmber = vec3(0.56, 0.38, 0.16);
  vec3 warmGold = vec3(0.84, 0.68, 0.39);
  vec3 creamTop = vec3(0.96, 0.88, 0.67);
  vec3 polarCollar = vec3(0.90, 0.85, 0.72);

  float streak = smoothstep(0.26, 0.78, swirl * 0.72 + fineWisps * 0.28);
  vec3 col = mix(deepAmber, warmGold, streak);
  col = mix(col, creamTop, smoothstep(0.42, 0.88, yWave * 0.55 + streak * 0.55));
  col = mix(col, polarCollar, smoothstep(0.68, 0.94, abs(yNorm)) * 0.55);
  return col;
}

// Cassini / Hubble natural-color Saturn atmosphere: multi-band butterscotch/champagne zones,
// Cassini Great White Spot / Dragon Storm ovals, Ribbon wave & North Polar Hexagon
vec3 saturnBandAlbedo(vec3 pLocal, float rotAngle) {
  float lat = asin(clamp(pLocal.y, -1.0, 1.0));
  float lon = atan(pLocal.x, pLocal.z) - rotAngle;
  float yNorm = lat / (PI * 0.5);

  vec3 pRot = rotY(rotAngle) * pLocal;
  float macroTurb = fbm3(vec3(pRot.x * 3.8, pRot.y * 18.0, pRot.z * 3.8)) - 0.5;
  float eddyNoise = fbm3(vec3(pRot.x * 7.5 + macroTurb * 1.4, pRot.y * 34.0, pRot.z * 7.5 - macroTurb * 1.4)) - 0.5;
  float fineStreak = fbm3(vec3(pRot.x * 11.0, pRot.y * 58.0, pRot.z * 11.0)) - 0.5;

  // Cassini Ribbon wave instability around 47 deg N (clearly visible undulating jet stream)
  float ribbonBand = exp(-pow((yNorm - 0.52) / 0.055, 2.0));
  float ribbonWave = sin(lon * 7.0 + macroTurb * 4.5) * 0.028 * ribbonBand;
  // Subtle equatorial wave modulation so zonal bands undulate smoothly as Saturn spins
  float eqWave = sin(lon * 5.0 - 0.8 + macroTurb * 3.0) * 0.014 * exp(-pow(yNorm / 0.32, 2.0));

  float b = yNorm + macroTurb * 0.052 + eddyNoise * 0.024 + fineStreak * 0.016 + ribbonWave + eqWave;

  // Authentic Cassini natural-color palette (bright creamy equatorial zone + sandy ochre/caramel belts)
  vec3 eqBrightCream = vec3(0.88, 0.79, 0.58);
  vec3 warmChampagne = vec3(0.75, 0.63, 0.43);
  vec3 caramelBelt = vec3(0.52, 0.38, 0.21);
  vec3 ochreBand = vec3(0.65, 0.51, 0.31);
  vec3 dustyOlive = vec3(0.47, 0.43, 0.31);
  vec3 polarGoldHaze = vec3(0.54, 0.49, 0.35);
  vec3 polarTealEye = vec3(0.15, 0.26, 0.30);

  // Equatorial Zone (bright creamy gold) + NEB / SEB warm caramel-ochre belts
  float eqZone = exp(-pow(b / 0.14, 2.0));
  float eqBelts = exp(-pow((abs(b) - 0.22) / 0.095, 2.0));
  float tempZones = 0.5 + 0.5 * sin(b * 34.0 + 0.5);
  float fineBands = 0.5 + 0.5 * cos(b * 78.0 - 0.8);
  float broadBands = 0.5 + 0.5 * sin(b * 15.0 + 1.2);

  vec3 col = mix(warmChampagne, ochreBand, broadBands * 0.55);
  col = mix(col, caramelBelt, eqBelts * 0.62);
  col = mix(col, eqBrightCream, eqZone * 0.72);
  col = mix(col, caramelBelt * 0.90, tempZones * 0.28 * smoothstep(0.16, 0.55, abs(b)));
  col = mix(col, eqBrightCream * 0.94, fineBands * 0.18);
  col = mix(col, dustyOlive, smoothstep(0.54, 0.76, abs(yNorm)) * 0.48);

  // Longitudinal atmospheric contrast: sheared convective cloud wisps, bright ammonia plumes & dark barges
  float stormWisps = smoothstep(0.06, 0.34, eddyNoise + fineStreak * 0.55)
                   * (1.0 - smoothstep(0.62, 0.86, abs(yNorm)));
  float darkEddies = smoothstep(0.10, 0.34, -eddyNoise)
                   * exp(-pow((abs(yNorm) - 0.28) / 0.18, 2.0));
  col = mix(col, vec3(0.95, 0.89, 0.74), stormWisps * 0.48);
  col = mix(col, caramelBelt * 0.76, darkEddies * 0.42);

  // Cassini Great White Spot / northern convective storm head + sheared trailing plume (~33 deg N)
  float dLonGws = atan(sin(lon - 0.55), cos(lon - 0.55));
  float gwsHead = exp(-pow(length(vec2(dLonGws * 5.2, (lat - 0.56) * 11.0)), 2.0));
  float gwsTail = exp(-pow((lat - 0.56 - 0.03 * sin(dLonGws * 6.0)) * 16.0, 2.0))
                * smoothstep(0.0, 0.18, dLonGws) * (1.0 - smoothstep(0.25, 1.45, dLonGws));
  // Southern "String of Pearls" / Dragon Storm bright convective ovals spaced across longitude
  float dLonO1 = atan(sin(lon + 1.45), cos(lon + 1.45));
  float dLonO2 = atan(sin(lon - 2.35), cos(lon - 2.35));
  float dLonO3 = atan(sin(lon + 2.70), cos(lon + 2.70));
  float oval1 = exp(-pow(length(vec2(dLonO1 * 6.0, (lat + 0.42) * 13.0)), 2.0));
  float oval2 = exp(-pow(length(vec2(dLonO2 * 6.5, (lat - 0.24) * 14.0)), 2.0));
  float darkBarge = exp(-pow(length(vec2(dLonO3 * 5.5, (lat + 0.25) * 15.0)), 2.0));

  float brightStorms = clamp(gwsHead * 0.92 + gwsTail * 0.52 + oval1 * 0.72 + oval2 * 0.60, 0.0, 1.0);
  col = mix(col, vec3(0.97, 0.94, 0.84), brightStorms * 0.68);
  col = mix(col, vec3(0.38, 0.26, 0.14), darkBarge * 0.48);

  // Iconic Cassini 6-sided North Polar Hexagon (75-78 deg N) + central hurricane eye
  float hexRadius = acos(clamp(pLocal.y, -1.0, 1.0)); // 0 at North Pole
  float hexShape = hexRadius * (1.0 + 0.075 * cos(lon * 6.0));
  float inHex = 1.0 - smoothstep(0.22, 0.27, hexShape);
  float hexJetEdge = exp(-pow((hexShape - 0.245) / 0.020, 2.0));
  float polarEye = 1.0 - smoothstep(0.03, 0.09, hexRadius);

  // Seasonal golden-teal Cassini polar hexagon interior + deep teal central vortex
  vec3 hexInterior = mix(polarTealEye, polarGoldHaze, smoothstep(0.06, 0.22, hexShape) * 0.65);
  col = mix(col, hexInterior, inHex * 0.90);
  col = mix(col, vec3(0.84, 0.74, 0.48), hexJetEdge * 0.55);
  col = mix(col, vec3(0.11, 0.16, 0.19), polarEye * 0.74);

  // Southern polar vortex (darker slate-olive with subtle Hubble decagon wave)
  float southMask = smoothstep(-0.78, -0.94, yNorm + 0.015 * cos(lon * 10.0));
  col = mix(col, polarTealEye * 0.88, southMask * 0.68);
  return col;
}

// Anti-aliased Cassini Saturn rings (D, C, B, Cassini Div + Huygens, A + Encke/Keeler, F Ring)
// Includes subtle Keplerian orbital drift of ice-particle arcs, B-ring spokes, and F-ring shepherd clumps
vec4 saturnRingProfile(float ringR, float ringAng, float rotAngle, float dr) {
  if (ringR < 1.15 || ringR > 2.42) {
    return vec4(0.0);
  }
  float fw = max(dr, 0.0015);
  // Attenuate high-frequency ringlets smoothly past Nyquist so zero moire shimmer occurs
  float att1 = clamp(1.0 - fw * 24.0, 0.0, 1.0);
  float att2 = clamp(1.0 - fw * 58.0, 0.0, 1.0);
  float att3 = clamp(1.0 - fw * 115.0, 0.0, 1.0);

  // Differential Keplerian orbital angle (inner rings orbit faster than outer rings)
  float keplerSpeed = pow(1.75 / max(ringR, 1.15), 1.5);
  float orbAng = ringAng - rotAngle * 0.48 * keplerSpeed;
  float iceArc = 0.5 + 0.5 * sin(orbAng * 3.0 + sin(ringR * 22.0) * 1.4);
  float fineClump = 0.5 + 0.5 * cos(orbAng * 7.0 - ringR * 35.0);

  float ringlets = 0.5
    + 0.22 * sin(ringR * 72.0) * att1
    + 0.18 * cos(ringR * 185.0 + 0.9) * att2
    + 0.14 * sin(ringR * 390.0 - 0.4) * att3;

  // D Ring (whisper-faint inner dust) [1.16 .. 1.23]
  float dRing = smoothstep(1.16, 1.19, ringR) * (1.0 - smoothstep(1.22, 1.24, ringR)) * 0.05;

  // C Ring (Crepe ring: translucent smoky slate-taupe with Maxwell ringlet) [1.23 .. 1.52]
  float cRing = smoothstep(1.23, 1.26, ringR) * (1.0 - smoothstep(1.50, 1.525, ringR)) * (0.20 + 0.08 * ringlets);
  float maxwellGap = 1.0 - exp(-pow((ringR - 1.45) / max(0.006, fw), 2.0)) * 0.72;
  cRing *= maxwellGap;

  // B Ring (bright, optically dense, multi-tiered creamy-ivory & sandy-gold bands + delicate Cassini spokes) [1.52 .. 1.94]
  float bEnv = smoothstep(1.515, 1.54, ringR) * (1.0 - smoothstep(1.92, 1.945, ringR));
  float bTier = 0.72 + 0.26 * smoothstep(1.62, 1.72, ringR) - 0.10 * exp(-pow((ringR - 1.66) / 0.035, 2.0));
  float spokeAng = ringAng - rotAngle * 0.62;
  float spokes = pow(max(0.0, cos(spokeAng * 2.0 + 0.4)), 6.0)
               * smoothstep(1.60, 1.70, ringR) * (1.0 - smoothstep(1.86, 1.92, ringR)) * 0.12;
  float bRing = bEnv * clamp(bTier * (0.82 + 0.24 * ringlets) - spokes, 0.0, 0.96);

  // Cassini Division [1.94 .. 2.02] with faint luminous Huygens Ringlet near inner edge (1.955)
  float huygens = exp(-pow((ringR - 1.956) / max(0.006, fw * 1.1), 2.0)) * 0.28;

  // A Ring [2.02 .. 2.29] with crisp Encke Gap (2.21) and Keeler Gap (2.28)
  float aEnv = smoothstep(2.012, 2.032, ringR) * (1.0 - smoothstep(2.275, 2.295, ringR));
  float aRing = aEnv * (0.56 + 0.18 * ringlets);
  float enckeGap = 1.0 - exp(-pow((ringR - 2.212) / max(0.0085, fw * 1.2), 2.0)) * 0.92;
  float keelerGap = 1.0 - exp(-pow((ringR - 2.282) / max(0.0045, fw * 1.0), 2.0)) * 0.80;
  aRing *= enckeGap * keelerGap;

  // F Ring (delicate bright braided shepherd-moon ring with orbiting Prometheus/Pandora clumps at ~2.365)
  float fBraid = 0.72 + 0.38 * (0.5 + 0.5 * sin(orbAng * 4.0 + 1.1)) + 0.22 * fineClump;
  float fRing = exp(-pow((ringR - 2.365) / max(0.0075, fw * 1.2), 2.0)) * 0.42 * fBraid;

  float alpha = clamp(dRing + cRing + bRing + huygens + aRing + fRing, 0.0, 0.96);

  // Authentic Cassini icy/sandy/charcoal ring color variations with subtle orbiting glint modulation
  float azShimmer = 0.93 + 0.09 * iceArc + 0.05 * fineClump * att1;
  vec3 cCol = vec3(0.30, 0.29, 0.30) * azShimmer;
  vec3 bInner = vec3(0.76, 0.67, 0.52);
  vec3 bBright = vec3(0.95, 0.89, 0.77);
  vec3 bSandy = vec3(0.84, 0.73, 0.55);
  vec3 bCol = mix(bInner, bBright, smoothstep(1.56, 1.80, ringR));
  bCol = mix(bCol, bSandy, (0.5 + 0.5 * sin(ringR * 44.0)) * 0.38 * att1);
  bCol *= (0.90 + 0.16 * ringlets) * azShimmer * (1.0 - spokes * 0.65);

  vec3 aCol = mix(vec3(0.68, 0.64, 0.57), vec3(0.84, 0.80, 0.73), ringlets) * azShimmer;
  vec3 fCol = vec3(0.88, 0.85, 0.79) * (0.85 + 0.25 * fineClump);

  vec3 col = cCol;
  col = mix(col, bCol, smoothstep(1.50, 1.545, ringR));
  col = mix(col, aCol, smoothstep(1.98, 2.035, ringR));
  col = mix(col, fCol, smoothstep(2.31, 2.36, ringR));
  return vec4(col, alpha);
}

// NASA 2024 True-Color + JWST NIRCam Uranus: pale cyan-aquamarine atmosphere,
// bright seasonal north polar cap + dark bounding collar lane + rolling methane storms & dark vortex
vec3 uranusBandAlbedo(vec3 pLocal, float rotAngle) {
  float lat = asin(clamp(pLocal.y, -1.0, 1.0));
  float lon = atan(pLocal.x, pLocal.z) - rotAngle;
  float yNorm = lat / (PI * 0.5);

  vec3 pRot = rotY(rotAngle) * pLocal;
  float fineFlow = fbm3(vec3(pRot.x * 4.8, pRot.y * 18.0, pRot.z * 4.8)) - 0.5;
  float cloudMottle = fbm3(vec3(pRot.x * 8.5, pRot.y * 28.0, pRot.z * 8.5)) - 0.5;
  // Subtle planetary Rossby wave along the polar collar edge so rotation reads smoothly
  float collarWave = sin(lon * 4.0 + fineFlow * 3.0) * 0.024 * exp(-pow((yNorm - 0.44) / 0.14, 2.0));
  float b = yNorm + fineFlow * 0.068 + cloudMottle * 0.022 + collarWave;

  // 2024 recalibrated pale glacial cyan-blue palette (softer & richer than flat mint)
  vec3 deepCyan = vec3(0.23, 0.53, 0.65);
  vec3 midAqua = vec3(0.37, 0.70, 0.79);
  vec3 paleIce = vec3(0.54, 0.82, 0.89);
  vec3 darkCollar = vec3(0.19, 0.46, 0.59);
  vec3 polarCapWhite = vec3(0.88, 0.95, 0.98);

  vec3 col = mix(deepCyan, midAqua, 0.55 + 0.45 * sin(b * 8.5));
  col = mix(col, paleIce, (0.5 + 0.5 * cos(b * 24.0 + 0.7)) * 0.26);
  col *= (0.91 + 0.18 * fineFlow + 0.09 * cloudMottle);

  // Iconic JWST dark lane bordering the equatorward edge of the north polar cap (~38-52 deg N)
  float collarLane = exp(-pow((b - 0.44) / 0.075, 2.0));
  col = mix(col, darkCollar, collarLane * 0.56);

  // Bright seasonal North Polar Cloud Cap (brightest at inner core, with textured swirls that rotate)
  float polarCapOuter = smoothstep(0.46, 0.84, b);
  float polarCapCore = smoothstep(0.72, 0.96, yNorm);
  float capTexture = 0.78 + 0.28 * fbm3(pRot * 10.5);
  col = mix(col, mix(paleIce, polarCapWhite, 0.68) * capTexture, polarCapOuter * 0.74);
  col = mix(col, polarCapWhite, polarCapCore * 0.48);

  // Subtle Keck/Hubble mid-latitude dark vortex (Uranus Dark Spot)
  float dLonDark = atan(sin(lon + 2.45), cos(lon + 2.45));
  float darkSpot = exp(-pow(length(vec2(dLonDark * 4.2, (lat - 0.34) * 8.2)), 2.0));
  col = mix(col, vec3(0.14, 0.36, 0.48), darkSpot * 0.52);

  // JWST bright localized convective methane storm clouds distributed around 360 deg of longitude
  // so storms continuously roll across the sunlit face as Uranus rotates on its 97.77 deg side
  float s1 = exp(-pow(length(vec2(atan(sin(lon - 0.35), cos(lon - 0.35)) * 4.0, (lat - 0.60) * 8.0)), 2.0));
  float s2 = exp(-pow(length(vec2(atan(sin(lon + 1.15), cos(lon + 1.15)) * 4.6, (lat - 0.46) * 8.8)), 2.0));
  float s3 = exp(-pow(length(vec2(atan(sin(lon - 1.95), cos(lon - 1.95)) * 3.8, (lat + 0.18) * 8.5)), 2.0));
  float s4 = exp(-pow(length(vec2(atan(sin(lon + 2.85), cos(lon + 2.85)) * 4.2, (lat - 0.12) * 9.0)), 2.0));
  float s5 = exp(-pow(length(vec2(atan(sin(lon - 0.95), cos(lon - 0.95)) * 3.2, (lat + 0.42) * 10.5)), 2.0));
  // Elongated bright methane cirrus streak near the dark collar edge
  float streakLon = atan(sin(lon + 0.55), cos(lon + 0.55));
  float sStreak = exp(-pow(length(vec2(streakLon * 2.2, (lat - 0.50) * 15.0)), 2.0));
  float storms = clamp(s1 * 0.88 + s2 * 0.78 + s3 * 0.72 + s4 * 0.74 + s5 * 0.64 + sStreak * 0.68, 0.0, 1.0);
  col = mix(col, vec3(0.95, 0.98, 1.0), storms * 0.82);
  return col;
}

// JWST NIRCam-resolved Uranus ring system (Zeta, 6/5/4, Alpha, Beta, Eta, Gamma, Delta, orbiting eccentric Epsilon)
vec4 uranusRingProfile(float ringR, float ringAng, float rotAngle, float dr) {
  if (ringR < 1.38 || ringR > 2.18) {
    return vec4(0.0);
  }
  float fw = max(dr, 0.002);
  float wThin = max(0.0085, fw * 1.15);
  float orbAng = ringAng - rotAngle * 0.55;

  // Diffuse inner Zeta ring (famously resolved by JWST!)
  float rZeta = smoothstep(1.40, 1.47, ringR) * (1.0 - smoothstep(1.52, 1.57, ringR)) * 0.14;
  // Inner rings 6, 5, 4
  float r654 = (
    exp(-pow((ringR - 1.60) / wThin, 2.0)) * 0.22 +
    exp(-pow((ringR - 1.635) / wThin, 2.0)) * 0.24 +
    exp(-pow((ringR - 1.665) / wThin, 2.0)) * 0.22
  );
  // Alpha & Beta rings
  float rAlpha = exp(-pow((ringR - 1.715) / (wThin * 1.1), 2.0)) * 0.34;
  float rBeta = exp(-pow((ringR - 1.76) / (wThin * 1.1), 2.0)) * 0.32;
  // Eta, Gamma, Delta rings with subtle orbiting arc shimmer
  float ringArc = 0.88 + 0.16 * sin(orbAng * 3.0 + ringR * 18.0);
  float rEta = exp(-pow((ringR - 1.815) / (wThin * 1.2), 2.0)) * 0.30 * ringArc;
  float rGamma = exp(-pow((ringR - 1.86) / (wThin * 1.1), 2.0)) * 0.42 * ringArc;
  float rDelta = exp(-pow((ringR - 1.91) / (wThin * 1.1), 2.0)) * 0.40 * ringArc;
  // Bright eccentric Epsilon ring (wider & brighter apoapsis lobe gently orbiting around Uranus)
  float epsMod = 0.74 + 0.32 * cos(orbAng - 0.65);
  float rEpsilon = exp(-pow((ringR - 2.02) / max(0.021 * epsMod, fw * 1.5), 2.0)) * (0.78 * epsMod);
  // Subtle outer dusty Mu/Nu glow
  float outerDust = smoothstep(2.06, 2.10, ringR) * (1.0 - smoothstep(2.13, 2.18, ringR)) * 0.08;

  float alpha = clamp(rZeta + r654 + rAlpha + rBeta + rEta + rGamma + rDelta + rEpsilon + outerDust, 0.0, 0.88);
  vec3 innerTint = vec3(0.56, 0.74, 0.84);
  vec3 epsTint = vec3(0.88, 0.96, 1.0);
  vec3 col = mix(innerTint, epsTint, clamp(rEpsilon * 1.35 + rGamma * 0.4, 0.0, 1.0));
  return vec4(col, alpha);
}

// NASA 2024 Calibrated + Voyager 2 / Hubble / JWST Neptune:
// Deep marine cerulean-azure belts, sculpted Great Dark Spot + companion clouds,
// Dark Spot 2 ("Wizard's Eye"), Scooter, JWST equatorial line & southern polar cloud ring
vec3 neptuneBandAlbedo(vec3 pLocal, float rotAngle, float timeSec) {
  float lat = asin(clamp(pLocal.y, -1.0, 1.0));
  float lon = atan(pLocal.x, pLocal.z) - rotAngle;
  float yNorm = lat / (PI * 0.5);

  vec3 pRot = rotY(rotAngle) * pLocal;
  float jetTurb = fbm3(vec3(pRot.x * 3.8 - timeSec * 0.018, pRot.y * 22.0, pRot.z * 3.8)) - 0.5;
  float fineEddy = fbm3(vec3(pRot.x * 11.0, pRot.y * 48.0, pRot.z * 11.0)) - 0.5;
  float b = yNorm + jetTurb * 0.062 + fineEddy * 0.018;

  // Rich oceanic cerulean / deep sapphire-cobalt palette (calibrated so sunlit side stays deep blue)
  vec3 deepOcean = vec3(0.028, 0.115, 0.44);
  vec3 richCerulean = vec3(0.052, 0.215, 0.62);
  vec3 marineAzure = vec3(0.105, 0.345, 0.76);
  vec3 darkVortex = vec3(0.014, 0.048, 0.26);

  vec3 col = mix(deepOcean, richCerulean, 0.52 + 0.48 * sin(b * 14.0 + 0.6));
  col = mix(col, marineAzure, (0.5 + 0.5 * cos(b * 30.0 - 0.8)) * 0.34);
  col = mix(col, deepOcean * 0.82, smoothstep(0.50, 0.88, abs(yNorm)) * 0.45);
  col *= (0.93 + 0.15 * fineEddy);

  // Subtle JWST-discovered equatorial circulation band
  float eqLine = exp(-pow(b / 0.042, 2.0));
  col = mix(col, vec3(0.16, 0.44, 0.84), eqLine * 0.26);

  // Sculpted Great Dark Spot (GDS) at ~-21 deg S with subtle internal swirl & bright companion clouds
  float dLonGDS = atan(sin(lon - 0.28), cos(lon - 0.28));
  float dLatGDS = lat + 0.36;
  vec2 gdsCoord = vec2(dLonGDS * 2.55, dLatGDS * 5.6);
  float gdsDist = length(gdsCoord);
  float gdsSwirl = 0.88 + 0.12 * sin(atan(gdsCoord.y, gdsCoord.x) * 3.0 + gdsDist * 5.0);
  float gdsMask = 1.0 - smoothstep(0.42, 1.02, gdsDist);
  col = mix(col, darkVortex * gdsSwirl, gdsMask * 0.88);
  // Subtle dark collar just around GDS
  col = mix(col, deepOcean * 0.75, exp(-pow((gdsDist - 1.05) / 0.20, 2.0)) * 0.35);

  // Sculpted bright white orographic methane-ice companion clouds hugging the southern/western GDS edge
  float compArc = exp(-pow((gdsDist - 0.94) / 0.14, 2.0))
                * smoothstep(-0.25, 0.35, -dLatGDS)
                * smoothstep(0.15, 0.85, 0.55 + 0.45 * sin(dLonGDS * 9.0 + fineEddy * 6.0));

  // Small Dark Spot 2 ("Wizard's Eye" at -54 deg S) with tiny bright central cloud core
  float dLonDS2 = atan(sin(lon + 1.15), cos(lon + 1.15));
  float dLatDS2 = lat + 0.92;
  float ds2Dist = length(vec2(dLonDS2 * 4.2, dLatDS2 * 8.2));
  col = mix(col, darkVortex * 0.9, (1.0 - smoothstep(0.35, 0.95, ds2Dist)) * 0.78);
  float ds2Core = exp(-pow(ds2Dist / 0.26, 2.0)) * 0.72;

  // "Scooter" bright triangular/chevron methane cloud near -42 deg S
  float dLonScoot = atan(sin(lon - 0.92), cos(lon - 0.92));
  float dLatScoot = lat + 0.72;
  float scootDist = length(vec2(dLonScoot * 7.5, dLatScoot * 12.0));
  float scooter = exp(-pow(scootDist / 0.55, 2.0)) * 0.82;

  // High-altitude supersonic white methane-ice cirrus streaks (sharp, stretched zonally)
  vec3 cirrusCoord = vec3(pRot.x * 2.2 - timeSec * 0.025, pRot.y * 44.0, pRot.z * 2.2);
  float cNoise = fbm3(cirrusCoord + vec3(jetTurb * 1.4, fineEddy * 0.8, 0.0));
  float cMask = smoothstep(0.67, 0.80, cNoise) * (1.0 - smoothstep(0.64, 0.90, abs(yNorm)));

  // JWST continuous high-latitude cloud ring surrounding the south polar vortex (~-68 deg S)
  float southRing = exp(-pow((yNorm + 0.74) / 0.045, 2.0)) * (0.42 + 0.45 * smoothstep(0.42, 0.72, cNoise));

  // Subtle projected shadow just south-east of thick high-altitude methane clouds (Voyager 2 detail)
  float shadowSample = smoothstep(0.68, 0.81, fbm3(cirrusCoord + vec3(0.06, -0.45, 0.0)));
  col *= (1.0 - shadowSample * 0.22 * (1.0 - cMask));

  float whiteCloud = clamp(compArc * 0.92 + cMask * 0.76 + scooter + ds2Core + southRing * 0.65, 0.0, 1.0);
  col = mix(col, vec3(0.86, 0.94, 1.0), whiteCloud * 0.86);
  return col;
}

// Realistic animated Solar Corona (boiling chromosphere + curving prominences + outward coronal streamers)
vec4 computeAnimatedSolarCorona(vec2 p, float rCirc, float planetRadius, float timeSec) {
  float alt = max(rCirc - planetRadius, 0.0) / max(1.0 - planetRadius, 0.01);
  float ang = atan(p.y, p.x);

  vec3 plumeCoord1 = vec3(cos(ang) * 2.6, sin(ang) * 2.6, alt * 3.8 - timeSec * 0.62);
  vec3 plumeCoord2 = vec3(cos(ang) * 6.4, sin(ang) * 6.4, alt * 7.6 - timeSec * 1.15);
  float streamer1 = fbm3(plumeCoord1);
  float streamer2 = fbm3(plumeCoord2);

  float helmetBias = 0.72 + 0.38 * pow(abs(cos(ang - 0.14)), 1.6);
  float radialRays = mix(0.42, 1.40, streamer1 * 0.66 + streamer2 * 0.34) * helmetBias;

  float fineFilaments = 0.76 + 0.24 * sin(ang * 19.0 + streamer1 * 6.0 - timeSec * 0.95)
                      * cos(ang * 11.0 - alt * 5.2 + timeSec * 0.62);

  // Animated magnetic solar prominences / plasma arches erupting around the solar limb
  float promAccum = 0.0;
  for (int idx = 0; idx < 4; idx++) {
    float fi = float(idx);
    float baseAng = fi * 1.57 + 0.42 + sin(timeSec * 0.16 + fi * 2.1) * 0.18;
    float dAng = atan(sin(ang - baseAng), cos(ang - baseAng));
    float loopSpan = 0.22 + 0.06 * sin(timeSec * 0.48 + fi * 1.7);
    float loopHeight = 0.26 + 0.11 * sin(timeSec * 0.66 + fi * 2.8);
    float archProfile = loopHeight * cos(clamp(dAng / loopSpan, -1.0, 1.0) * PI * 0.5);
    float onArch = exp(-pow((alt - archProfile) / 0.042, 2.0)) * smoothstep(loopSpan, loopSpan * 0.25, abs(dAng));
    float turbulence = 0.55 + 0.45 * noise2(vec2(dAng * 26.0 + timeSec * 1.05, alt * 28.0 - timeSec * 1.6));
    promAccum += onArch * turbulence * (0.55 + 0.45 * sin(timeSec * 0.78 + fi * 1.9));
  }
  promAccum *= smoothstep(0.46, 0.02, alt);

  float chromoWave = 0.84 + 0.16 * noise2(vec2(ang * 18.0 + timeSec * 0.55, timeSec * 1.15));
  float chromosphere = exp(-alt * 14.0) * chromoWave;
  float innerCorona = exp(-alt * 4.4) * radialRays * fineFilaments;
  float outerCorona = exp(-alt * 2.2) * radialRays * (1.0 - smoothstep(0.18, 1.0, alt));
  float fadeEdge = 1.0 - smoothstep(0.76, 1.0, alt);

  vec3 innerCol = vec3(1.0, 0.84, 0.42) * chromosphere * 1.38;
  vec3 midCol = vec3(1.0, 0.46, 0.08) * innerCorona * 0.74;
  vec3 outerCol = vec3(0.95, 0.24, 0.04) * outerCorona * 0.36;
  vec3 promCol = vec3(1.0, 0.34, 0.09) * promAccum * 1.28;

  vec3 color = (innerCol + midCol + outerCol + promCol) * fadeEdge;
  float alpha = clamp((chromosphere * 1.1 + innerCorona * 0.56 + outerCorona * 0.28 + promAccum * 0.78) * fadeEdge, 0.0, 1.0);
  return vec4(color, alpha);
}

// Analytical ray-oblate-ellipsoid intersection for ray O + t*D against (x^2 + (y/oblate)^2 + z^2 = 1)
vec2 intersectOblateSphere(vec3 ro, vec3 rd, float oblate) {
  vec3 invScale = vec3(1.0, 1.0 / oblate, 1.0);
  vec3 roS = ro * invScale;
  vec3 rdS = rd * invScale;
  float a = dot(rdS, rdS);
  float b = dot(roS, rdS);
  float c = dot(roS, roS) - 1.0;
  float disc = b * b - a * c;
  if (disc < 0.0) {
    return vec2(-1.0, -1.0);
  }
  float sqrtDisc = sqrt(disc);
  return vec2((-b - sqrtDisc) / a, (-b + sqrtDisc) / a);
}

// Shared true 3D ray-traced ringed planet shading (Saturn = 4, Uranus = 7)
vec4 shadeRingedPlanet(
  vec2 p,
  int bodyKind,
  float rotation,
  float axialTilt,
  float pitch,
  vec3 L,
  vec3 V,
  float pixelSize
) {
  bool isUranus = (bodyKind == 7);
  float scale = isUranus ? 0.45 : 0.415;
  float oblate = isUranus ? 0.977 : 0.902;

  vec3 ro = vec3(p / scale, 4.0);
  vec3 rd = vec3(0.0, 0.0, -1.0);

  mat3 viewToPlanet = rotX(pitch) * rotZ(-axialTilt);
  mat3 planetToView = rotZ(axialTilt) * rotX(-pitch);
  vec3 roP = viewToPlanet * ro;
  vec3 rdP = normalize(viewToPlanet * rd);
  vec3 sunP = normalize(viewToPlanet * L);

  vec2 sphHit = intersectOblateSphere(roP, rdP, oblate);
  bool hitSphere = sphHit.x > 0.0;

  float denom = abs(rdP.y) < 1e-5 ? 1e-5 : rdP.y;
  float ringT = -roP.y / denom;
  vec3 ringPosP = roP + rdP * ringT;
  float ringR = length(ringPosP.xz);
  float ringAng = atan(ringPosP.x, ringPosP.z);
  // Analytic radial pixel footprint on the oblique ring plane to eliminate ring moire aliasing
  float ringDr = (pixelSize / scale) / max(abs(rdP.y), 0.14);

  vec4 ringData = vec4(0.0);
  if (ringT > 0.0) {
    ringData = isUranus
      ? uranusRingProfile(ringR, ringAng, rotation, ringDr)
      : saturnRingProfile(ringR, ringAng, rotation, ringDr);
  }
  bool hitRing = ringData.a > 0.004;

  vec3 planetCol = vec3(0.0);
  float planetAlpha = 0.0;
  if (hitSphere) {
    vec3 hitP = roP + rdP * sphHit.x;
    vec3 nLocal = normalize(vec3(hitP.x, hitP.y / (oblate * oblate), hitP.z));
    vec3 nView = normalize(planetToView * nLocal);
    float nDotV = max(dot(nView, V), 0.0);
    float nDotL = dot(nView, L);

    vec3 albedo = isUranus
      ? uranusBandAlbedo(normalize(hitP), rotation)
      : saturnBandAlbedo(normalize(hitP), rotation);

    float ringShadow = 1.0;
    if (nDotL > -0.05 && abs(sunP.y) > 1e-4) {
      float tShadow = -hitP.y / sunP.y;
      if (tShadow > 0.0) {
        vec3 shadowHit = hitP + sunP * tShadow;
        float shadowR = length(shadowHit.xz);
        float shadowAng = atan(shadowHit.x, shadowHit.z);
        float shadowA = isUranus
          ? uranusRingProfile(shadowR, shadowAng, rotation, 0.012).a
          : saturnRingProfile(shadowR, shadowAng, rotation, 0.012).a;
        ringShadow = 1.0 - shadowA * (isUranus ? 0.52 : 0.80);
      }
    }

    float diffuse = smoothstep(-0.08, 0.14, nDotL) * max(nDotL * 0.90 + 0.10, 0.0);
    float limbDark = mix(isUranus ? 0.74 : 0.66, 1.0, pow(nDotV, 0.35));
    vec3 sunTint = isUranus ? vec3(0.96, 0.99, 1.0) : vec3(1.0, 0.97, 0.90);
    vec3 sunlit = albedo * sunTint * diffuse * (isUranus ? 1.32 : 1.36) * ringShadow * limbDark;
    vec3 ambient = albedo * (isUranus ? vec3(0.014, 0.024, 0.032) : vec3(0.014, 0.014, 0.022));
    float fresnel = pow(1.0 - nDotV, isUranus ? 3.2 : 4.0) * smoothstep(-0.18, 0.35, nDotL);
    vec3 limbTint = isUranus ? vec3(0.55, 0.92, 1.0) : vec3(0.80, 0.66, 0.42);
    vec3 limbHaze = limbTint * fresnel * (isUranus ? 0.52 : 0.34);

    planetCol = sunlit + ambient + limbHaze;
    planetAlpha = smoothstep(0.0, 0.055, nDotV);
  }

  vec3 ringCol = vec3(0.0);
  float ringAlpha = 0.0;
  if (hitRing) {
    vec2 shadowHit = intersectOblateSphere(ringPosP + sunP * 0.002, sunP, oblate);
    float inShadow = (shadowHit.x > 0.0) ? 1.0 : 0.0;
    vec3 perp = ringPosP - sunP * dot(ringPosP, sunP);
    float cylDist = length(vec3(perp.x, perp.y / oblate, perp.z));
    float softShadow = 1.0 - inShadow * (1.0 - smoothstep(0.975, 1.015, cylDist)) * 0.94;

    // Subtle opposition-surge icy phase brightening + warm/cool starlight scatter
    float phaseBoost = 1.0 + 0.14 * max(dot(L, V), 0.0);
    float ringIllum = (isUranus ? (0.50 + 0.50 * abs(sunP.y)) : (0.38 + 0.62 * abs(sunP.y))) * 1.18 * phaseBoost * softShadow;
    vec3 ringSunTint = isUranus ? vec3(0.94, 0.99, 1.0) : vec3(1.0, 0.96, 0.89);
    ringCol = ringData.rgb * ringSunTint * ringIllum;
    ringAlpha = ringData.a;
  }

  vec3 combined = vec3(0.0);
  float combinedAlpha = 0.0;
  if (hitRing && (!hitSphere || ringT > sphHit.x)) {
    combined = ringCol * ringAlpha;
    combinedAlpha = ringAlpha;
    if (hitSphere) {
      combined = planetCol * planetAlpha + combined * (1.0 - planetAlpha);
      combinedAlpha = planetAlpha + combinedAlpha * (1.0 - planetAlpha);
    }
  } else {
    if (hitSphere) {
      combined = planetCol * planetAlpha;
      combinedAlpha = planetAlpha;
    }
    if (hitRing) {
      combined = ringCol * ringAlpha + combined * (1.0 - ringAlpha);
      combinedAlpha = ringAlpha + combinedAlpha * (1.0 - ringAlpha);
    }
  }

  if (combinedAlpha <= 0.001) {
    return vec4(0.0);
  }
  vec3 unpremul = combined / max(combinedAlpha, 1e-4);
  vec3 srgb = pow(acesToneMap(unpremul), vec3(1.0 / 2.2));
  return vec4(srgb * combinedAlpha, combinedAlpha);
}
`;

const FRAGMENT_SHADER_WEBGL2 = `#version 300 es
precision highp float;

in vec2 vNdc;
out vec4 fragColor;

uniform sampler2D uMainTex;
uniform vec2 uResolution;
uniform int uBodyKind;
uniform float uRotation;
uniform float uTime;
uniform float uAxialTilt;
uniform float uPitch;
uniform vec3 uSunDir;
uniform float uTexturesReady;

${SHARED_SHADER_BODY}

vec2 wrapDeriv(vec2 deriv) {
  deriv.x -= floor(deriv.x + 0.5);
  return clamp(deriv, vec2(-0.08), vec2(0.08));
}

vec4 sampleEquirect(sampler2D tex, vec2 uv, vec2 ddx, vec2 ddy) {
  return textureGrad(tex, uv, ddx, ddy);
}

void main() {
  vec2 p = vNdc;
  float pixelSize = 2.0 / max(min(uResolution.x, uResolution.y), 1.0);
  vec3 L = normalize(uSunDir);
  vec3 V = vec3(0.0, 0.0, 1.0);

  // True 3D ray-traced ringed giants (Saturn = 4, Uranus = 7)
  if (uBodyKind == 4 || uBodyKind == 7) {
    fragColor = shadeRingedPlanet(p, uBodyKind, uRotation, uAxialTilt, uPitch, L, V, pixelSize);
    return;
  }

  float planetRadius = (uBodyKind == 0) ? 0.68 : 0.855;
  float baseOblate = (uBodyKind == 3) ? 0.935 : ((uBodyKind == 8) ? 0.983 : 1.0);
  float cosPitch = cos(uPitch);
  float sinPitch = sin(uPitch);
  float oblate = sqrt(baseOblate * baseOblate * cosPitch * cosPitch + sinPitch * sinPitch);

  mat3 viewToPlanet = rotX(uPitch) * rotZ(-uAxialTilt);
  mat3 planetToView = transpose(viewToPlanet);

  vec2 pRolled = (rotZ(-uAxialTilt) * vec3(p, 0.0)).xy;
  vec2 spEllip = vec2(pRolled.x, pRolled.y / oblate) / planetRadius;
  float rEllip = length(spEllip);
  float rCirc = length(p);

  // --- Outer Corona / Atmospheric Halo ---
  vec3 haloColor = vec3(0.0);
  float haloAlpha = 0.0;
  if (uBodyKind == 0) {
    if (rCirc > planetRadius - pixelSize * 1.5 && rCirc < 1.0) {
      vec4 corona = computeAnimatedSolarCorona(p, rCirc, planetRadius, uTime);
      haloColor = corona.rgb;
      haloAlpha = corona.a;
    }
  } else if (uBodyKind == 2 || uBodyKind == 3 || uBodyKind == 6 || uBodyKind == 8) {
    if (rEllip > 1.0 - pixelSize * 1.5 && rCirc < 1.0) {
      float alt = max(rEllip - 1.0, 0.0) / max((1.0 / planetRadius) - 1.0, 0.05);
      vec2 radialDir = p / max(rCirc, 0.0001);
      float limbSun = dot(vec3(radialDir, 0.16), L);
      float sunEnv = smoothstep(-0.28, 0.42, limbSun);
      float innerRim = exp(-alt * (uBodyKind == 6 ? 10.5 : 13.5));
      float outerScatter = exp(-alt * (uBodyKind == 6 ? 4.0 : 5.0)) * (1.0 - smoothstep(0.12, 1.0, alt));
      float density = (innerRim * 0.62 + outerScatter * 0.22) * (1.0 - smoothstep(0.78, 1.0, alt));
      vec3 atmoTint = vec3(0.8, 0.6, 0.4);
      if (uBodyKind == 2) {
        atmoTint = mix(vec3(0.74, 0.26, 0.12), vec3(0.98, 0.58, 0.36), innerRim);
      } else if (uBodyKind == 3) {
        atmoTint = mix(vec3(0.68, 0.52, 0.34), vec3(0.94, 0.82, 0.64), innerRim);
      } else if (uBodyKind == 6) {
        atmoTint = mix(vec3(0.86, 0.62, 0.24), vec3(1.0, 0.92, 0.68), innerRim);
      } else {
        atmoTint = mix(vec3(0.04, 0.18, 0.78), vec3(0.24, 0.56, 0.98), innerRim);
      }
      float intensity = density * (0.015 + 0.985 * sunEnv);
      float strength = (uBodyKind == 6 || uBodyKind == 8) ? 0.76 : 0.60;
      haloColor = atmoTint * intensity * strength;
      haloAlpha = clamp(intensity * 0.82, 0.0, 1.0);
    }
  }

  float planetMask = 1.0 - smoothstep(1.0 - pixelSize * 1.35, 1.0 + pixelSize * 0.75, rEllip);

  // Compute sphere normal & equirectangular UV uniformly before branching
  vec2 spClamped = spEllip / max(1.0, rEllip);
  float zEllip = sqrt(max(1.0 - dot(spClamped, spClamped), 0.0));
  vec3 nRolled = normalize(vec3(spClamped.x, spClamped.y / oblate, max(zEllip, 1e-4)));
  vec3 N = normalize(rotZ(uAxialTilt) * nRolled);
  vec3 pLocal = normalize(rotX(uPitch) * vec3(spClamped.x, spClamped.y, max(zEllip, 1e-4)));

  float driftOffset = 0.0;
  if (uBodyKind == 0) {
    driftOffset = (1.0 - 0.28 * pLocal.y * pLocal.y) * uTime * 0.014;
  }
  vec2 uv = dirToEquirectUV(pLocal, uRotation + driftOffset);
  vec2 uvDdx = wrapDeriv(dFdx(uv));
  vec2 uvDdy = wrapDeriv(dFdy(uv));

  if (planetMask <= 0.0005) {
    vec3 mappedHalo = pow(acesToneMap(haloColor), vec3(1.0 / 2.2));
    fragColor = vec4(mappedHalo * haloAlpha, haloAlpha);
    return;
  }

  float nDotV = max(dot(N, V), 0.0);
  float nDotL = dot(N, L);
  vec3 planetColor = vec3(0.0);

  vec3 eastLocal = normalize(vec3(pLocal.z, 0.0, -pLocal.x) + vec3(0.0, 0.0, 1e-4));
  vec3 northLocal = normalize(cross(pLocal, eastLocal));
  vec3 T = normalize(planetToView * eastLocal);
  vec3 B = normalize(planetToView * northLocal);

  if (uBodyKind == 0) {
    // --- SUN: Crisp 4K SDO photosphere with subtle, realistic slow convective plasma shimmer ---
    vec3 pRot = rotY(uRotation + driftOffset) * pLocal;

    // Gentle, slow convective UV drift so active regions and filaments breathe subtly without distortion
    float flowX = fbm3(pRot * 4.5 + vec3(uTime * 0.08, -uTime * 0.06, uTime * 0.07)) - 0.5;
    float flowY = fbm3(pRot * 4.5 + vec3(-uTime * 0.06, uTime * 0.09, -uTime * 0.05) + vec3(9.4, 3.1, -5.7)) - 0.5;
    vec2 uvFlowA = vec2(fract(uv.x + flowX * 0.0045), clamp(uv.y + flowY * 0.0032, 0.002, 0.998));
    vec2 uvFlowB = vec2(fract(uv.x - flowX * 0.0032 - uTime * 0.0025), clamp(uv.y - flowY * 0.0024, 0.002, 0.998));

    vec3 tex1 = pow(max(sampleEquirect(uMainTex, uvFlowA, uvDdx, uvDdy).rgb, vec3(0.0)), vec3(2.2));
    vec3 tex2 = pow(max(sampleEquirect(uMainTex, uvFlowB, uvDdx, uvDdy).rgb, vec3(0.0)), vec3(2.2));
    vec3 plasma = mix(tex1, tex2, 0.24);

    // Delicate fine photospheric micro-granulation (keeps 4K SDO texture sharp and natural)
    vec2 gran = solarGranules3(pRot * 34.0 + vec3(flowX, flowY, flowX - flowY) * 0.35, uTime * 0.28);
    float thermalShimmer = 0.94 + 0.12 * fbm3(pRot * 16.0 + vec3(0.0, uTime * 0.14, -uTime * 0.12));
    plasma = mix(plasma, plasma * vec3(0.86, 0.42, 0.12), gran.y * 0.10);
    plasma *= thermalShimmer;
    plasma += vec3(1.0, 0.86, 0.48) * gran.x * 0.045;
    plasma = mix(vec3(1.2, 0.48, 0.06), plasma, uTexturesReady);

    float mu = clamp(nDotV, 0.0, 1.0);
    vec3 limbDark = vec3(
      0.38 + 0.62 * pow(mu, 0.45),
      0.16 + 0.84 * pow(mu, 0.72),
      0.04 + 0.96 * pow(mu, 1.05)
    );
    float hotFaculae = smoothstep(0.46, 0.95, luma(plasma));
    planetColor = plasma * limbDark * 2.18
                + vec3(1.0, 0.90, 0.58) * hotFaculae * mu * (0.48 + 0.12 * thermalShimmer);
    float rimShimmer = 0.88 + 0.12 * sin(atan(p.y, p.x) * 14.0 + uTime * 0.75 + flowX * 3.0);
    planetColor += vec3(1.0, 0.34, 0.05) * pow(1.0 - mu, 3.5) * 0.96 * rimShimmer;
  } else if (uBodyKind == 5) {
    // --- MERCURY: Authentic NASA MESSENGER geology, dark LRM, volcanic plains & aligned relief taps ---
    vec3 pRot = rotY(uRotation) * pLocal;
    vec3 mWarp = mercuryWarp(pRot);
    vec4 surf = mercurySurface(pRot, mWarp);
    float eps = 0.0038;
    vec3 eRot = rotY(uRotation) * eastLocal;
    vec3 nRot = rotY(uRotation) * northLocal;
    float h0 = mercuryReliefHeight(pRot, mWarp);
    float hE = mercuryReliefHeight(normalize(pRot + eRot * eps), mWarp);
    float hN = mercuryReliefHeight(normalize(pRot + nRot * eps), mWarp);
    vec3 nSurf = normalize(N - T * ((hE - h0) / eps) * 0.036 - B * ((hN - h0) / eps) * 0.036);

    float surfNdotL = dot(nSurf, L);
    float lommel = max(surfNdotL, 0.0) / max(max(surfNdotL, 0.0) + nDotV * 0.64 + 0.08, 0.08);
    float shadowEdge = smoothstep(-0.04, 0.08, nDotL);
    // Calibrated MESSENGER exposure so Mercury stays dark, rich charcoal/taupe instead of chalky white
    vec3 direct = surf.rgb * vec3(1.0, 0.98, 0.94) * lommel * shadowEdge * 2.05;
    vec3 ambient = surf.rgb * vec3(0.014, 0.015, 0.020);
    planetColor = direct + ambient;
  } else if (uBodyKind == 6) {
    // --- VENUS: Super-rotating golden sulfuric-acid clouds + thick buttercream limb ---
    vec3 pRot = rotY(uRotation) * pLocal;
    vec3 venusAlbedo = venusCloudAlbedo(pRot, uTime);
    float diffuse = smoothstep(-0.14, 0.24, nDotL) * max(nDotL * 0.86 + 0.14, 0.0);
    float limbDark = mix(0.76, 1.0, pow(nDotV, 0.28));
    vec3 direct = venusAlbedo * vec3(1.0, 0.97, 0.90) * diffuse * 1.48 * limbDark;
    vec3 ambient = venusAlbedo * vec3(0.018, 0.014, 0.010);
    float fresnel = pow(1.0 - nDotV, 3.2) * smoothstep(-0.24, 0.36, nDotL);
    vec3 venusAtmo = vec3(1.0, 0.86, 0.56) * fresnel * 0.68;
    planetColor = direct + ambient + venusAtmo;
  } else if (uBodyKind == 8) {
    // --- NEPTUNE: 2024 Calibrated deep marine cerulean-azure + GDS + methane cirrus ---
    vec3 nepAlbedo = neptuneBandAlbedo(pLocal, uRotation, uTime);
    float diffuse = smoothstep(-0.10, 0.18, nDotL) * max(nDotL * 0.86 + 0.14, 0.0);
    float limbDark = mix(0.58, 1.0, pow(nDotV, 0.40));
    // Calibrated exposure preserves rich deep oceanic azure without blowing out to pale sky blue
    vec3 direct = nepAlbedo * vec3(0.94, 0.97, 1.0) * diffuse * 1.24 * limbDark;
    vec3 ambient = nepAlbedo * vec3(0.014, 0.022, 0.052);
    float fresnel = pow(1.0 - nDotV, 3.6) * smoothstep(-0.22, 0.38, nDotL);
    vec3 nepAtmo = vec3(0.16, 0.48, 0.96) * fresnel * 0.54;
    planetColor = direct + ambient + nepAtmo;
  } else {
    // --- TEXTURED BODIES: Moon (1), Mars (2), Jupiter (3) using 4K un-cropped maps ---
    vec3 texSRGB = sampleEquirect(uMainTex, uv, uvDdx, uvDdy).rgb;
    vec3 texLinear = pow(max(texSRGB, vec3(0.0)), vec3(2.2));
    vec3 nSurf = N;

    if (uBodyKind == 1 || uBodyKind == 2) {
      vec2 texel = vec2(1.0 / 4096.0, 1.0 / 2048.0);
      float hR = luma(sampleEquirect(uMainTex, vec2(fract(uv.x + texel.x), uv.y), uvDdx, uvDdy).rgb);
      float hL = luma(sampleEquirect(uMainTex, vec2(fract(uv.x - texel.x), uv.y), uvDdx, uvDdy).rgb);
      float hU = luma(sampleEquirect(uMainTex, vec2(uv.x, clamp(uv.y - texel.y, 0.001, 0.999)), uvDdx, uvDdy).rgb);
      float hD = luma(sampleEquirect(uMainTex, vec2(uv.x, clamp(uv.y + texel.y, 0.001, 0.999)), uvDdx, uvDdy).rgb);
      float reliefStrength = (uBodyKind == 1) ? 1.35 : 1.10;
      nSurf = normalize(N - T * (hR - hL) * reliefStrength - B * (hU - hD) * reliefStrength);
    }

    float surfNdotL = dot(nSurf, L);

    if (uBodyKind == 1) {
      vec3 lunarBase = mix(vec3(0.18, 0.18, 0.19), texLinear, uTexturesReady) * vec3(1.02, 1.00, 0.96);
      float lommel = max(surfNdotL, 0.0) / max(max(surfNdotL, 0.0) + nDotV * 0.65 + 0.08, 0.08);
      float shadowEdge = smoothstep(-0.04, 0.08, nDotL);
      planetColor = lunarBase * vec3(1.0, 0.99, 0.97) * lommel * shadowEdge * 1.98
                  + lunarBase * vec3(0.012, 0.018, 0.032);
    } else if (uBodyKind == 2) {
      float g = luma(texSRGB);
      vec3 darkBasalt = vec3(0.10, 0.032, 0.016);
      vec3 rustHighland = vec3(0.46, 0.135, 0.048);
      vec3 ochreDust = vec3(0.78, 0.35, 0.14);
      vec3 marsColor = mix(darkBasalt, rustHighland, smoothstep(0.12, 0.56, g));
      marsColor = mix(marsColor, ochreDust, smoothstep(0.54, 0.92, g));
      float polarCap = smoothstep(0.87, 0.95, abs(pLocal.y) + (g - 0.5) * 0.09);
      marsColor = mix(marsColor, vec3(0.90, 0.87, 0.84), polarCap);
      marsColor = mix(vec3(0.38, 0.12, 0.04), marsColor, uTexturesReady);

      float diffuse = smoothstep(-0.07, 0.12, surfNdotL) * max(surfNdotL * 0.92 + 0.08, 0.0);
      float fresnel = pow(1.0 - nDotV, 3.8) * smoothstep(-0.20, 0.35, nDotL);
      planetColor = marsColor * vec3(1.0, 0.96, 0.90) * diffuse * 1.50
                  + marsColor * vec3(0.012, 0.008, 0.014)
                  + vec3(0.88, 0.44, 0.22) * fresnel * 0.48;
    } else {
      vec3 pRot = rotY(uRotation + driftOffset) * pLocal;
      float microSwirl = (fbm3(vec3(pRot.x * 16.0, pRot.y * 42.0, pRot.z * 16.0)) - 0.5) * 0.06;
      vec3 jupAlbedo = mix(vec3(0.42, 0.32, 0.22), texLinear, uTexturesReady) * (1.0 + microSwirl);
      float jl = luma(jupAlbedo);
      jupAlbedo = mix(vec3(jl), jupAlbedo, 1.14) * vec3(1.03, 1.00, 0.96);

      float diffuse = smoothstep(-0.09, 0.16, nDotL) * max(nDotL * 0.88 + 0.12, 0.0);
      float limbDark = mix(0.62, 1.0, pow(nDotV, 0.38));
      float fresnel = pow(1.0 - nDotV, 4.4) * smoothstep(-0.18, 0.38, nDotL);
      planetColor = jupAlbedo * vec3(1.0, 0.97, 0.92) * diffuse * 1.40 * limbDark
                  + jupAlbedo * vec3(0.012, 0.011, 0.018)
                  + vec3(0.86, 0.72, 0.52) * fresnel * 0.34;
    }
  }

  vec3 linearCombined = mix(haloColor, planetColor + haloColor * (1.0 - planetMask), planetMask);
  float finalAlpha = max(planetMask, haloAlpha);
  vec3 srgb = pow(acesToneMap(linearCombined), vec3(1.0 / 2.2));
  fragColor = vec4(srgb * finalAlpha, finalAlpha);
}
`;

const FRAGMENT_SHADER_WEBGL1 = `
precision highp float;

varying vec2 vNdc;

uniform sampler2D uMainTex;
uniform vec2 uResolution;
uniform int uBodyKind;
uniform float uRotation;
uniform float uTime;
uniform float uAxialTilt;
uniform float uPitch;
uniform vec3 uSunDir;
uniform float uTexturesReady;

${SHARED_SHADER_BODY}

void main() {
  vec2 p = vNdc;
  float pixelSize = 2.0 / max(min(uResolution.x, uResolution.y), 1.0);
  vec3 L = normalize(uSunDir);
  vec3 V = vec3(0.0, 0.0, 1.0);

  if (uBodyKind == 4 || uBodyKind == 7) {
    gl_FragColor = shadeRingedPlanet(p, uBodyKind, uRotation, uAxialTilt, uPitch, L, V, pixelSize);
    return;
  }

  float planetRadius = (uBodyKind == 0) ? 0.68 : 0.855;
  float baseOblate = (uBodyKind == 3) ? 0.935 : ((uBodyKind == 8) ? 0.983 : 1.0);
  float cosPitch = cos(uPitch);
  float sinPitch = sin(uPitch);
  float oblate = sqrt(baseOblate * baseOblate * cosPitch * cosPitch + sinPitch * sinPitch);
  vec2 pRolled = (rotZ(-uAxialTilt) * vec3(p, 0.0)).xy;
  vec2 spEllip = vec2(pRolled.x, pRolled.y / oblate) / planetRadius;
  float rEllip = length(spEllip);
  float rCirc = length(p);

  vec3 haloColor = vec3(0.0);
  float haloAlpha = 0.0;
  if (uBodyKind == 0 && rCirc > planetRadius - pixelSize * 1.5 && rCirc < 1.0) {
    vec4 corona = computeAnimatedSolarCorona(p, rCirc, planetRadius, uTime);
    haloColor = corona.rgb;
    haloAlpha = corona.a;
  }

  float planetMask = 1.0 - smoothstep(1.0 - pixelSize * 1.35, 1.0 + pixelSize * 0.75, rEllip);
  if (planetMask <= 0.0005) {
    vec3 mappedHalo = pow(acesToneMap(haloColor), vec3(1.0 / 2.2));
    gl_FragColor = vec4(mappedHalo * haloAlpha, haloAlpha);
    return;
  }

  vec2 spClamped = spEllip / max(1.0, rEllip);
  float zEllip = sqrt(max(1.0 - dot(spClamped, spClamped), 0.0));
  vec3 N = normalize(rotZ(uAxialTilt) * normalize(vec3(spClamped.x, spClamped.y / oblate, max(zEllip, 1e-4))));
  vec3 pLocal = normalize(rotX(uPitch) * vec3(spClamped.x, spClamped.y, max(zEllip, 1e-4)));
  vec2 uv = dirToEquirectUV(pLocal, uRotation);

  float nDotV = max(dot(N, V), 0.0);
  float nDotL = dot(N, L);
  vec3 planetColor = vec3(0.0);

  if (uBodyKind == 0) {
    vec3 pRot = rotY(uRotation) * pLocal;
    float shimmer = 0.94 + 0.12 * fbm3(pRot * 14.0 + vec3(0.0, uTime * 0.14, -uTime * 0.12));
    vec3 texLinear = pow(max(texture2D(uMainTex, uv).rgb, vec3(0.0)), vec3(2.2));
    vec3 plasma = texLinear * shimmer;
    float mu = clamp(nDotV, 0.0, 1.0);
    vec3 limbDark = vec3(0.38 + 0.62 * pow(mu, 0.45), 0.16 + 0.84 * pow(mu, 0.72), 0.04 + 0.96 * pow(mu, 1.05));
    planetColor = mix(vec3(1.2, 0.48, 0.06), plasma, uTexturesReady) * limbDark * 2.15
                + vec3(1.0, 0.34, 0.05) * pow(1.0 - mu, 3.5) * 0.96;
  } else if (uBodyKind == 5) {
    vec3 pRot = rotY(uRotation) * pLocal;
    vec4 surf = mercurySurface(pRot, mercuryWarp(pRot));
    float lommel = max(nDotL, 0.0) / max(max(nDotL, 0.0) + nDotV * 0.64 + 0.08, 0.08);
    planetColor = surf.rgb * lommel * smoothstep(-0.04, 0.08, nDotL) * 2.05 + surf.rgb * vec3(0.014, 0.015, 0.020);
  } else if (uBodyKind == 6) {
    vec3 vAlb = venusCloudAlbedo(rotY(uRotation) * pLocal, uTime);
    float diffuse = smoothstep(-0.14, 0.24, nDotL) * max(nDotL * 0.86 + 0.14, 0.0);
    planetColor = vAlb * diffuse * 1.48 + vec3(1.0, 0.86, 0.56) * pow(1.0 - nDotV, 3.2) * smoothstep(-0.24, 0.36, nDotL) * 0.68;
  } else if (uBodyKind == 8) {
    vec3 nAlb = neptuneBandAlbedo(pLocal, uRotation, uTime);
    float diffuse = smoothstep(-0.10, 0.18, nDotL) * max(nDotL * 0.86 + 0.14, 0.0);
    planetColor = nAlb * diffuse * 1.24 + vec3(0.16, 0.48, 0.96) * pow(1.0 - nDotV, 3.6) * smoothstep(-0.22, 0.38, nDotL) * 0.54;
  } else {
    vec3 texSRGB = texture2D(uMainTex, uv).rgb;
    vec3 texLinear = pow(max(texSRGB, vec3(0.0)), vec3(2.2));
    if (uBodyKind == 1) {
      vec3 lunarBase = mix(vec3(0.18, 0.18, 0.19), texLinear, uTexturesReady);
      float lommel = max(nDotL, 0.0) / max(max(nDotL, 0.0) + nDotV * 0.65 + 0.08, 0.08);
      planetColor = lunarBase * lommel * smoothstep(-0.04, 0.08, nDotL) * 1.98 + lunarBase * vec3(0.012, 0.018, 0.032);
    } else if (uBodyKind == 2) {
      float g = luma(texSRGB);
      vec3 marsColor = mix(mix(vec3(0.10, 0.032, 0.016), vec3(0.46, 0.135, 0.048), smoothstep(0.12, 0.56, g)), vec3(0.78, 0.35, 0.14), smoothstep(0.54, 0.92, g));
      marsColor = mix(marsColor, vec3(0.90, 0.87, 0.84), smoothstep(0.87, 0.95, abs(pLocal.y) + (g - 0.5) * 0.09));
      float diffuse = smoothstep(-0.07, 0.12, nDotL) * max(nDotL * 0.92 + 0.08, 0.0);
      planetColor = mix(vec3(0.38, 0.12, 0.04), marsColor, uTexturesReady) * diffuse * 1.50;
    } else {
      vec3 jupAlbedo = mix(vec3(0.42, 0.32, 0.22), texLinear, uTexturesReady);
      float diffuse = smoothstep(-0.09, 0.16, nDotL) * max(nDotL * 0.88 + 0.12, 0.0);
      planetColor = jupAlbedo * diffuse * 1.40 * mix(0.62, 1.0, pow(nDotV, 0.38));
    }
  }

  vec3 linearCombined = mix(haloColor, planetColor + haloColor * (1.0 - planetMask), planetMask);
  float finalAlpha = max(planetMask, haloAlpha);
  vec3 srgb = pow(acesToneMap(linearCombined), vec3(1.0 / 2.2));
  gl_FragColor = vec4(srgb * finalAlpha, finalAlpha);
}
`;

export interface CelestialWebGLController {
  render: (params: CelestialRenderParams) => void;
  resize: (width: number, height: number) => void;
  dispose: () => void;
  isTexturesLoaded: () => boolean;
}

export function createCelestialWebGLRenderer(
  canvas: HTMLCanvasElement,
  textureUrl: string | null,
  onTexturesReady?: () => void,
  onTextureError?: () => void,
): CelestialWebGLController | null {
  const bundle = initFullscreenWebGLProgram(
    canvas,
    FRAGMENT_SHADER_WEBGL2,
    FRAGMENT_SHADER_WEBGL1,
  );
  if (!bundle) return null;

  const { gl, program, quadBuffer } = bundle;

  const uniforms = {
    mainTex: gl.getUniformLocation(program, "uMainTex"),
    resolution: gl.getUniformLocation(program, "uResolution"),
    bodyKind: gl.getUniformLocation(program, "uBodyKind"),
    rotation: gl.getUniformLocation(program, "uRotation"),
    time: gl.getUniformLocation(program, "uTime"),
    axialTilt: gl.getUniformLocation(program, "uAxialTilt"),
    pitch: gl.getUniformLocation(program, "uPitch"),
    sunDir: gl.getUniformLocation(program, "uSunDir"),
    texturesReady: gl.getUniformLocation(program, "uTexturesReady"),
  };

  const mainTexture = createPlaceholderTexture(gl, [140, 120, 96, 255]);
  gl.uniform1i(uniforms.mainTex, 0);

  let disposed = false;
  let textureLoaded = textureUrl === null;

  if (textureUrl !== null) {
    uploadEquirectTexture({
      bundle,
      unit: 0,
      targetTex: mainTexture,
      url: textureUrl,
      isDisposed: () => disposed,
      onSuccess: () => {
        textureLoaded = true;
        onTexturesReady?.();
      },
      onError: () => {
        onTextureError?.();
      },
    });
  }

  const resize = (width: number, height: number) => {
    if (disposed) return;
    resizeWebGLCanvas(canvas, gl, width, height);
  };

  const render = (params: CelestialRenderParams) => {
    if (disposed) return;
    gl.useProgram(program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, mainTexture);

    gl.uniform2f(uniforms.resolution, canvas.width, canvas.height);
    gl.uniform1i(uniforms.bodyKind, getBodyKindId(params.bodyKind));
    gl.uniform1f(uniforms.rotation, params.rotationRad);
    gl.uniform1f(uniforms.time, params.timeSec);
    gl.uniform1f(uniforms.axialTilt, params.axialTiltRad);
    gl.uniform1f(uniforms.pitch, params.pitchRad);
    gl.uniform3f(
      uniforms.sunDir,
      params.sunDirection[0],
      params.sunDirection[1],
      params.sunDirection[2],
    );
    gl.uniform1f(uniforms.texturesReady, params.texturesReady);

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    if (mainTexture) gl.deleteTexture(mainTexture);
    if (quadBuffer) gl.deleteBuffer(quadBuffer);
    gl.deleteProgram(program);
  };

  return {
    render,
    resize,
    dispose,
    isTexturesLoaded: () => textureLoaded,
  };
}

export {
  FRAGMENT_SHADER_WEBGL1 as CELESTIAL_FRAGMENT_SHADER_WEBGL1,
  FRAGMENT_SHADER_WEBGL2 as CELESTIAL_FRAGMENT_SHADER_WEBGL2,
};
