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

export const BODY_KIND_ID: Record<CelestialBodyKind, number> = {
  sun: 0,
  moon: 1,
  mars: 2,
  jupiter: 3,
  saturn: 4,
  mercury: 5,
  venus: 6,
  uranus: 7,
  neptune: 8,
};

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

// 3D spherical crater field (returns vec2(heightOffset, ejectaRayMask))
vec2 craterLayer3(vec3 p, float scale, float depth) {
  vec3 sp = p * scale;
  vec3 cell = floor(sp);
  vec3 frac = fract(sp);
  float bestH = 0.0;
  float rays = 0.0;
  for (int z = -1; z <= 1; z++) {
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec3 offset = vec3(float(x), float(y), float(z));
        vec3 cid = cell + offset;
        vec3 rnd = hash33(cid);
        vec3 center = offset + 0.16 + rnd * 0.68;
        vec3 delta = frac - center;
        float dist = length(delta);
        float radius = 0.16 + rnd.z * 0.34;
        float u = dist / radius;
        if (u < 1.38) {
          // Bowl depression + raised crater rim
          float bowl = smoothstep(0.0, 0.84, u);
          float rim = exp(-pow((u - 0.96) / 0.16, 2.0)) * 0.38;
          float cH = (bowl - 1.0) * depth + rim * depth;
          bestH += cH;
        }
        if (rnd.x > 0.76 && u > 0.75 && u < 3.4) {
          float ang = atan(delta.y, delta.x + delta.z * 0.7);
          float raySpoke = pow(max(0.0, 0.5 + 0.5 * sin(ang * (7.0 + floor(rnd.y * 8.0)) + rnd.z * 12.0)), 4.0);
          rays += raySpoke * exp(-(u - 0.75) * 1.15) * 0.45;
        }
      }
    }
  }
  return vec2(bestH, clamp(rays, 0.0, 1.0));
}

// Analytical Mercury height & mineralogical albedo on rotated 3D sphere point
vec4 mercurySurface(vec3 pRot) {
  float macro = fbm3(pRot * 2.6);
  float fine = fbm3(pRot * 14.0 + vec3(4.2, -2.8, 7.1));
  vec2 cLarge = craterLayer3(pRot, 3.2, 0.42);
  vec2 cMed = craterLayer3(pRot + vec3(2.3, -1.7, 3.1), 8.5, 0.24);
  vec2 cSmall = craterLayer3(pRot + vec3(-4.1, 3.6, 1.9), 21.0, 0.11);

  float height = macro * 0.35 + fine * 0.08 + cLarge.x + cMed.x + cSmall.x;
  float ejecta = clamp(cLarge.y * 0.85 + cMed.y * 0.55, 0.0, 1.0);

  // Authentic MESSENGER regolith palette (charcoal maria, warm silicate grey, bright rays)
  vec3 darkPlain = vec3(0.11, 0.105, 0.105);
  vec3 midRegolith = vec3(0.24, 0.225, 0.215);
  vec3 warmHighland = vec3(0.36, 0.33, 0.295);
  vec3 brightRay = vec3(0.56, 0.545, 0.52);

  vec3 col = mix(darkPlain, midRegolith, smoothstep(0.22, 0.62, macro + fine * 0.25));
  col = mix(col, warmHighland, smoothstep(0.50, 0.85, macro + cLarge.x * 0.65));
  col = mix(col, darkPlain * 0.82, clamp(-cLarge.x * 1.1, 0.0, 0.45));
  col = mix(col, brightRay, ejecta * 0.68);
  return vec4(col, height);
}

// Mariner 10 / Akatsuki super-rotating sulfuric acid clouds for Venus
vec3 venusCloudAlbedo(vec3 pRot, float timeSec) {
  float lat = asin(clamp(pRot.y, -1.0, 1.0));
  float lon = atan(pRot.x, pRot.z);
  float yNorm = lat / (PI * 0.5);

  // Differential super-rotation (equator sweeps faster than poles)
  float drift = timeSec * (0.045 * (1.0 - 0.38 * yNorm * yNorm));
  vec3 q = rotY(drift) * pRot;

  // Characteristic planetary-scale Y-chevron atmospheric Rossby wave
  float chevronPhase = lon + drift - abs(yNorm) * 1.75;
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

// Cassini-inspired procedural Saturn banded atmosphere + polar hexagon
vec3 saturnBandAlbedo(vec3 pLocal, float rotAngle) {
  float lat = asin(clamp(pLocal.y, -1.0, 1.0));
  float lon = atan(pLocal.x, pLocal.z) - rotAngle;
  float yNorm = lat / (PI * 0.5);

  vec3 pRot = rotY(-rotAngle) * pLocal;
  float turb = (fbm3(vec3(pRot.x * 4.0, pRot.y * 22.0, pRot.z * 4.0)) - 0.5) * 0.042;
  float b = yNorm + turb;

  vec3 eqCream = vec3(0.80, 0.70, 0.49);
  vec3 midGold = vec3(0.64, 0.52, 0.33);
  vec3 warmBand = vec3(0.50, 0.38, 0.22);
  vec3 paleZone = vec3(0.76, 0.68, 0.50);
  vec3 polarTeal = vec3(0.22, 0.29, 0.31);

  float z1 = 0.5 + 0.5 * sin(b * 28.0);
  float z2 = 0.5 + 0.5 * cos(b * 58.0 + 1.1);
  float z3 = 0.5 + 0.5 * sin(b * 12.0 - 0.4);

  vec3 col = mix(midGold, eqCream, smoothstep(0.0, 0.34, 1.0 - abs(b) * 1.45));
  col = mix(col, warmBand, z1 * 0.42 * smoothstep(0.06, 0.42, abs(b)));
  col = mix(col, paleZone, z2 * 0.28);
  col = mix(col, midGold * 0.85, z3 * 0.22);

  // Subtle Cassini polar hexagon modulation near North/South pole
  float hexWave = 1.0 + 0.045 * cos(lon * 6.0);
  float polarMask = smoothstep(0.74, 0.94, abs(yNorm) * hexWave);
  col = mix(col, polarTeal, polarMask * 0.74);
  return col;
}

// Saturn ring optical density and icy tint across radial distance r in [1.22, 2.34]
vec4 saturnRingProfile(float ringR) {
  if (ringR < 1.22 || ringR > 2.34) {
    return vec4(0.0);
  }
  float fine = 0.5 + 0.30 * sin(ringR * 185.0) + 0.20 * cos(ringR * 440.0) + 0.12 * sin(ringR * 920.0);

  float cRing = smoothstep(1.22, 1.27, ringR) * (1.0 - smoothstep(1.49, 1.53, ringR)) * 0.26;
  float bRing = smoothstep(1.51, 1.55, ringR) * (1.0 - smoothstep(1.91, 1.94, ringR)) * (0.78 + 0.20 * fine);
  float aRing = smoothstep(2.01, 2.04, ringR) * (1.0 - smoothstep(2.30, 2.33, ringR)) * (0.58 + 0.16 * fine);
  float enckeGap = 1.0 - exp(-pow((ringR - 2.22) / 0.010, 2.0)) * 0.88;
  float keelerGap = 1.0 - exp(-pow((ringR - 2.31) / 0.005, 2.0)) * 0.75;
  aRing *= enckeGap * keelerGap;

  float alpha = clamp(cRing + bRing + aRing, 0.0, 0.95);

  vec3 cCol = vec3(0.32, 0.29, 0.26);
  vec3 bCol = mix(vec3(0.76, 0.68, 0.54), vec3(0.94, 0.88, 0.76), fine);
  vec3 aCol = mix(vec3(0.62, 0.56, 0.46), vec3(0.80, 0.74, 0.64), fine);

  vec3 col = cCol;
  col = mix(col, bCol, smoothstep(1.50, 1.56, ringR));
  col = mix(col, aCol, smoothstep(1.98, 2.05, ringR));
  return vec4(col, alpha);
}

// Uranus pale cyan-aquamarine ice giant atmosphere + Voyager/JWST polar hood
vec3 uranusBandAlbedo(vec3 pLocal, float rotAngle) {
  float lat = asin(clamp(pLocal.y, -1.0, 1.0));
  float yNorm = lat / (PI * 0.5);
  vec3 pRot = rotY(-rotAngle) * pLocal;
  float wispy = (fbm3(vec3(pRot.x * 3.0, pRot.y * 16.0, pRot.z * 3.0)) - 0.5) * 0.06;
  float b = yNorm + wispy;

  vec3 baseAqua = vec3(0.42, 0.76, 0.82);
  vec3 paleBand = vec3(0.56, 0.86, 0.90);
  vec3 deepCyan = vec3(0.28, 0.62, 0.72);
  vec3 polarHood = vec3(0.72, 0.92, 0.94);

  vec3 col = mix(deepCyan, baseAqua, 0.55 + 0.45 * sin(b * 9.0));
  col = mix(col, paleBand, (0.5 + 0.5 * cos(b * 22.0)) * 0.22);
  // Brighter summer polar hood (visible in JWST & Voyager imagery)
  col = mix(col, polarHood, smoothstep(0.42, 0.92, yNorm) * 0.48);
  return col;
}

// Uranus razor-thin icy/dusty vertical rings (Epsilon, Delta, Gamma, Eta, Alpha/Beta)
vec4 uranusRingProfile(float ringR) {
  if (ringR < 1.52 || ringR > 2.08) {
    return vec4(0.0);
  }
  float rAlpha = exp(-pow((ringR - 1.66) / 0.014, 2.0)) * 0.26;
  float rBeta = exp(-pow((ringR - 1.72) / 0.012, 2.0)) * 0.24;
  float rEta = exp(-pow((ringR - 1.79) / 0.014, 2.0)) * 0.28;
  float rGamma = exp(-pow((ringR - 1.85) / 0.012, 2.0)) * 0.34;
  float rDelta = exp(-pow((ringR - 1.91) / 0.012, 2.0)) * 0.32;
  float rEpsilon = exp(-pow((ringR - 2.00) / 0.024, 2.0)) * 0.72;
  float dustSheet = smoothstep(1.54, 1.64, ringR) * (1.0 - smoothstep(1.98, 2.06, ringR)) * 0.07;

  float alpha = clamp(rAlpha + rBeta + rEta + rGamma + rDelta + rEpsilon + dustSheet, 0.0, 0.80);
  vec3 col = mix(vec3(0.54, 0.68, 0.74), vec3(0.84, 0.94, 0.98), clamp(rEpsilon * 1.4, 0.0, 1.0));
  return vec4(col, alpha);
}

// Neptune deep cobalt-azure methane bands + Great Dark Spot + high-altitude methane cirrus
vec3 neptuneBandAlbedo(vec3 pLocal, float rotAngle, float timeSec) {
  float lat = asin(clamp(pLocal.y, -1.0, 1.0));
  float lon = atan(pLocal.x, pLocal.z) - rotAngle;
  float yNorm = lat / (PI * 0.5);

  vec3 pRot = rotY(-rotAngle) * pLocal;
  float jetShear = fbm3(vec3(pRot.x * 3.2 + timeSec * 0.015, pRot.y * 18.0, pRot.z * 3.2));
  float b = yNorm + (jetShear - 0.5) * 0.08;

  vec3 royalBlue = vec3(0.06, 0.17, 0.62);
  vec3 cobaltBand = vec3(0.09, 0.28, 0.78);
  vec3 brightAzure = vec3(0.18, 0.44, 0.88);
  vec3 darkSpotCol = vec3(0.025, 0.065, 0.34);

  vec3 col = mix(royalBlue, cobaltBand, 0.5 + 0.5 * sin(b * 15.0 + 0.4));
  col = mix(col, brightAzure, (0.5 + 0.5 * cos(b * 32.0 - 0.9)) * 0.36);

  // Great Dark Spot oval near -22 deg S
  float dLon = atan(sin(lon - 0.35), cos(lon - 0.35));
  float dLat = lat + 0.38;
  float spotDist = length(vec2(dLon * 2.35, dLat * 5.2));
  float spotMask = 1.0 - smoothstep(0.45, 1.05, spotDist);
  col = mix(col, darkSpotCol, spotMask * 0.82);

  // Bright white methane-ice companion clouds hugging the Great Dark Spot + scattered streaks
  float companion = exp(-pow((spotDist - 0.92) / 0.22, 2.0)) * smoothstep(-0.15, 0.35, dLat);
  float streakNoise = fbm3(vec3(pRot.x * 2.4, pRot.y * 28.0, pRot.z * 2.4) + vec3(timeSec * 0.02, 0.0, 0.0));
  float cirrus = smoothstep(0.68, 0.84, streakNoise) * (1.0 - smoothstep(0.65, 0.92, abs(yNorm)));
  float whiteCloud = clamp(companion * 0.85 + cirrus * 0.65, 0.0, 1.0);
  col = mix(col, vec3(0.84, 0.93, 1.0), whiteCloud * 0.82);
  return col;
}

// Realistic animated Solar Corona (boiling chromosphere + curving prominences + outward coronal streamers)
vec4 computeAnimatedSolarCorona(vec2 p, float rCirc, float planetRadius, float timeSec) {
  float alt = max(rCirc - planetRadius, 0.0) / max(1.0 - planetRadius, 0.01);
  float ang = atan(p.y, p.x);

  // Outward-streaming radial coronal plasma plumes (advected radially with time)
  vec3 plumeCoord1 = vec3(cos(ang) * 2.6, sin(ang) * 2.6, alt * 3.8 - timeSec * 0.55);
  vec3 plumeCoord2 = vec3(cos(ang) * 6.2, sin(ang) * 6.2, alt * 7.2 - timeSec * 1.05);
  float streamer1 = fbm3(plumeCoord1);
  float streamer2 = fbm3(plumeCoord2);

  // Equatorial helmet streamers (subtle dipole/quadrupole solar magnetic field shape)
  float helmetBias = 0.72 + 0.38 * pow(abs(cos(ang - 0.14)), 1.6);
  float radialRays = mix(0.42, 1.38, streamer1 * 0.68 + streamer2 * 0.32) * helmetBias;

  // Fine high-frequency coronal filaments streaming outward
  float fineFilaments = 0.78 + 0.22 * sin(ang * 19.0 + streamer1 * 6.0 - timeSec * 0.85)
                      * cos(ang * 11.0 - alt * 5.0 + timeSec * 0.55);

  // Animated magnetic solar prominences / plasma loops erupting near the limb
  float promAccum = 0.0;
  for (int idx = 0; idx < 4; idx++) {
    float fi = float(idx);
    float baseAng = fi * 1.57 + 0.42 + sin(timeSec * 0.14 + fi * 2.1) * 0.16;
    float dAng = atan(sin(ang - baseAng), cos(ang - baseAng));
    float loopSpan = 0.22 + 0.06 * sin(timeSec * 0.45 + fi * 1.7);
    float loopHeight = 0.26 + 0.10 * sin(timeSec * 0.62 + fi * 2.8);
    float archProfile = loopHeight * cos(clamp(dAng / loopSpan, -1.0, 1.0) * PI * 0.5);
    float onArch = exp(-pow((alt - archProfile) / 0.042, 2.0)) * smoothstep(loopSpan, loopSpan * 0.25, abs(dAng));
    float turbulence = 0.55 + 0.45 * noise2(vec2(dAng * 26.0 + timeSec * 0.9, alt * 28.0 - timeSec * 1.4));
    promAccum += onArch * turbulence * (0.55 + 0.45 * sin(timeSec * 0.75 + fi * 1.9));
  }
  promAccum *= smoothstep(0.46, 0.02, alt);

  // Spicule / chromospheric edge boiling
  float chromoWave = 0.85 + 0.15 * noise2(vec2(ang * 16.0 + timeSec * 0.4, timeSec * 0.9));
  float chromosphere = exp(-alt * 14.0) * chromoWave;
  float innerCorona = exp(-alt * 4.4) * radialRays * fineFilaments;
  float outerCorona = exp(-alt * 2.2) * radialRays * (1.0 - smoothstep(0.18, 1.0, alt));
  float fadeEdge = 1.0 - smoothstep(0.76, 1.0, alt);

  vec3 innerCol = vec3(1.0, 0.84, 0.42) * chromosphere * 1.35;
  vec3 midCol = vec3(1.0, 0.46, 0.08) * innerCorona * 0.72;
  vec3 outerCol = vec3(0.95, 0.24, 0.04) * outerCorona * 0.36;
  vec3 promCol = vec3(1.0, 0.34, 0.09) * promAccum * 1.25;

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
  vec3 V
) {
  bool isUranus = (bodyKind == 7);
  float scale = isUranus ? 0.45 : 0.42;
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
  vec4 ringData = vec4(0.0);
  if (ringT > 0.0) {
    ringData = isUranus ? uranusRingProfile(ringR) : saturnRingProfile(ringR);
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
        float shadowA = isUranus ? uranusRingProfile(shadowR).a : saturnRingProfile(shadowR).a;
        ringShadow = 1.0 - shadowA * (isUranus ? 0.55 : 0.78);
      }
    }

    float diffuse = smoothstep(-0.08, 0.14, nDotL) * max(nDotL * 0.90 + 0.10, 0.0);
    float limbDark = mix(isUranus ? 0.76 : 0.68, 1.0, pow(nDotV, 0.35));
    vec3 sunTint = isUranus ? vec3(0.96, 0.99, 1.0) : vec3(1.0, 0.97, 0.91);
    vec3 sunlit = albedo * sunTint * diffuse * 1.36 * ringShadow * limbDark;
    vec3 ambient = albedo * (isUranus ? vec3(0.015, 0.025, 0.032) : vec3(0.014, 0.014, 0.022));
    float fresnel = pow(1.0 - nDotV, isUranus ? 3.5 : 4.2) * smoothstep(-0.18, 0.35, nDotL);
    vec3 limbTint = isUranus ? vec3(0.42, 0.88, 0.98) : vec3(0.76, 0.62, 0.38);
    vec3 limbHaze = limbTint * fresnel * (isUranus ? 0.44 : 0.32);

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

    float ringIllum = (isUranus ? (0.48 + 0.52 * abs(sunP.y)) : (0.36 + 0.64 * abs(sunP.y))) * 1.18 * softShadow;
    vec3 ringSunTint = isUranus ? vec3(0.92, 0.98, 1.0) : vec3(1.0, 0.96, 0.89);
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
    fragColor = shadeRingedPlanet(p, uBodyKind, uRotation, uAxialTilt, uPitch, L, V);
    return;
  }

  float planetRadius = (uBodyKind == 0) ? 0.68 : 0.855;
  float oblate = (uBodyKind == 3) ? 0.935 : ((uBodyKind == 8) ? 0.983 : 1.0);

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
        atmoTint = mix(vec3(0.06, 0.24, 0.88), vec3(0.32, 0.66, 1.0), innerRim);
      }
      float intensity = density * (0.015 + 0.985 * sunEnv);
      float strength = (uBodyKind == 6 || uBodyKind == 8) ? 0.78 : 0.60;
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

  // Subtle zonal wind shear for Jupiter, differential solar rotation for Sun
  float driftOffset = 0.0;
  if (uBodyKind == 3) {
    driftOffset = sin(pLocal.y * 14.0) * uTime * 0.008;
  } else if (uBodyKind == 0) {
    driftOffset = (1.0 - 0.28 * pLocal.y * pLocal.y) * uTime * 0.012;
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

  // Local tangent basis for relief shading
  vec3 eastLocal = normalize(vec3(pLocal.z, 0.0, -pLocal.x) + vec3(0.0, 0.0, 1e-4));
  vec3 northLocal = normalize(cross(pLocal, eastLocal));
  vec3 T = normalize(planetToView * eastLocal);
  vec3 B = normalize(planetToView * northLocal);

  if (uBodyKind == 0) {
    // --- SUN: 4K SDO photosphere + boiling 3D granulation + active flare glow ---
    vec3 pRot = rotY(-(uRotation + driftOffset)) * pLocal;
    vec3 tex1 = pow(max(sampleEquirect(uMainTex, uv, uvDdx, uvDdy).rgb, vec3(0.0)), vec3(2.2));
    vec2 uv2 = vec2(fract(uv.x - uTime * 0.0055), clamp(uv.y + sin(uv.x * TWO_PI * 5.0 + uTime * 0.45) * 0.0045, 0.001, 0.999));
    vec3 tex2 = pow(max(sampleEquirect(uMainTex, uv2, uvDdx, uvDdy).rgb, vec3(0.0)), vec3(2.2));
    vec3 plasma = mix(tex1, tex2, 0.34);

    // Real-time animated boiling solar granulation
    float boil = fbm3(pRot * 18.0 + vec3(0.0, uTime * 0.28, -uTime * 0.22));
    plasma *= (0.86 + 0.30 * boil);
    plasma = mix(vec3(1.2, 0.48, 0.06), plasma, uTexturesReady);

    float mu = clamp(nDotV, 0.0, 1.0);
    vec3 limbDark = vec3(
      0.38 + 0.62 * pow(mu, 0.44),
      0.16 + 0.84 * pow(mu, 0.72),
      0.04 + 0.96 * pow(mu, 1.05)
    );
    float hotFaculae = smoothstep(0.42, 0.94, luma(plasma));
    planetColor = plasma * limbDark * 2.25 + vec3(1.0, 0.90, 0.56) * hotFaculae * mu * 0.62;
    // Animated fiery chromospheric rim blending into the corona
    float rimShimmer = 0.82 + 0.18 * sin(atan(p.y, p.x) * 14.0 + uTime * 1.1);
    planetColor += vec3(1.0, 0.34, 0.05) * pow(1.0 - mu, 3.4) * 1.05 * rimShimmer;
  } else if (uBodyKind == 5) {
    // --- MERCURY: High-detail 3D Voronoi craters + ejecta rays + Lommel-Seeliger ---
    vec3 pRot = rotY(-uRotation) * pLocal;
    vec4 surf = mercurySurface(pRot);
    float eps = 0.0045;
    vec3 eRot = rotY(-uRotation) * eastLocal;
    vec3 nRot = rotY(-uRotation) * northLocal;
    float hE = mercurySurface(normalize(pRot + eRot * eps)).w;
    float hN = mercurySurface(normalize(pRot + nRot * eps)).w;
    vec3 nSurf = normalize(N - T * ((hE - surf.w) / eps) * 0.042 - B * ((hN - surf.w) / eps) * 0.042);

    float surfNdotL = dot(nSurf, L);
    float lommel = max(surfNdotL, 0.0) / max(max(surfNdotL, 0.0) + nDotV * 0.62 + 0.08, 0.08);
    float shadowEdge = smoothstep(-0.04, 0.08, nDotL);
    vec3 direct = surf.rgb * vec3(1.0, 0.985, 0.95) * lommel * shadowEdge * 2.35;
    vec3 ambient = surf.rgb * vec3(0.012, 0.013, 0.018);
    planetColor = direct + ambient;
  } else if (uBodyKind == 6) {
    // --- VENUS: Super-rotating golden sulfuric-acid clouds + thick buttercream limb ---
    vec3 pRot = rotY(-uRotation) * pLocal;
    vec3 venusAlbedo = venusCloudAlbedo(pRot, uTime);
    float diffuse = smoothstep(-0.14, 0.24, nDotL) * max(nDotL * 0.86 + 0.14, 0.0);
    float limbDark = mix(0.76, 1.0, pow(nDotV, 0.28));
    vec3 direct = venusAlbedo * vec3(1.0, 0.97, 0.90) * diffuse * 1.48 * limbDark;
    vec3 ambient = venusAlbedo * vec3(0.018, 0.014, 0.010);
    float fresnel = pow(1.0 - nDotV, 3.2) * smoothstep(-0.24, 0.36, nDotL);
    vec3 venusAtmo = vec3(1.0, 0.86, 0.56) * fresnel * 0.68;
    planetColor = direct + ambient + venusAtmo;
  } else if (uBodyKind == 8) {
    // --- NEPTUNE: Deep azure-cobalt methane bands + Great Dark Spot + methane cirrus ---
    vec3 nepAlbedo = neptuneBandAlbedo(pLocal, uRotation, uTime);
    float diffuse = smoothstep(-0.10, 0.18, nDotL) * max(nDotL * 0.88 + 0.12, 0.0);
    float limbDark = mix(0.64, 1.0, pow(nDotV, 0.36));
    vec3 direct = nepAlbedo * vec3(0.95, 0.98, 1.0) * diffuse * 1.55 * limbDark;
    vec3 ambient = nepAlbedo * vec3(0.012, 0.018, 0.042);
    float fresnel = pow(1.0 - nDotV, 3.4) * smoothstep(-0.22, 0.38, nDotL);
    vec3 nepAtmo = vec3(0.24, 0.58, 1.0) * fresnel * 0.62;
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
      // Un-squeezed 4K Jupiter + subtle micro-turbulence sharpening for crisp browser zoom
      vec3 pRot = rotY(-(uRotation + driftOffset)) * pLocal;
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
    gl_FragColor = shadeRingedPlanet(p, uBodyKind, uRotation, uAxialTilt, uPitch, L, V);
    return;
  }

  float planetRadius = (uBodyKind == 0) ? 0.68 : 0.855;
  float oblate = (uBodyKind == 3) ? 0.935 : ((uBodyKind == 8) ? 0.983 : 1.0);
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
    vec3 texLinear = pow(max(texture2D(uMainTex, uv).rgb, vec3(0.0)), vec3(2.2));
    float mu = clamp(nDotV, 0.0, 1.0);
    vec3 limbDark = vec3(0.38 + 0.62 * pow(mu, 0.44), 0.16 + 0.84 * pow(mu, 0.72), 0.04 + 0.96 * pow(mu, 1.05));
    planetColor = mix(vec3(1.2, 0.48, 0.06), texLinear, uTexturesReady) * limbDark * 2.20
                + vec3(1.0, 0.34, 0.05) * pow(1.0 - mu, 3.4) * 1.0;
  } else if (uBodyKind == 5) {
    vec4 surf = mercurySurface(rotY(-uRotation) * pLocal);
    float lommel = max(nDotL, 0.0) / max(max(nDotL, 0.0) + nDotV * 0.62 + 0.08, 0.08);
    planetColor = surf.rgb * lommel * smoothstep(-0.04, 0.08, nDotL) * 2.30 + surf.rgb * vec3(0.012, 0.013, 0.018);
  } else if (uBodyKind == 6) {
    vec3 vAlb = venusCloudAlbedo(rotY(-uRotation) * pLocal, uTime);
    float diffuse = smoothstep(-0.14, 0.24, nDotL) * max(nDotL * 0.86 + 0.14, 0.0);
    planetColor = vAlb * diffuse * 1.48 + vec3(1.0, 0.86, 0.56) * pow(1.0 - nDotV, 3.2) * smoothstep(-0.24, 0.36, nDotL) * 0.68;
  } else if (uBodyKind == 8) {
    vec3 nAlb = neptuneBandAlbedo(pLocal, uRotation, uTime);
    float diffuse = smoothstep(-0.10, 0.18, nDotL) * max(nDotL * 0.88 + 0.12, 0.0);
    planetColor = nAlb * diffuse * 1.55 + vec3(0.24, 0.58, 1.0) * pow(1.0 - nDotV, 3.4) * smoothstep(-0.22, 0.38, nDotL) * 0.62;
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

  if (textureUrl === null) {
    onTexturesReady?.();
  } else {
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
    gl.uniform1i(uniforms.bodyKind, BODY_KIND_ID[params.bodyKind]);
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
