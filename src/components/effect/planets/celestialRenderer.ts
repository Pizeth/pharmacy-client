export type CelestialBodyKind = "sun" | "moon" | "mars" | "jupiter" | "saturn";

export const PLANET_TEXTURE_URLS = {
  sun: "/static/textures/sun_2k.webp",
  moon: "/static/textures/moon_2k.webp",
  mars: "/static/textures/mars_2k.webp",
  jupiter: "/static/textures/jupiter_2k.webp",
  sphereDisplace: "/static/textures/earth_sphere_displace.svg",
} as const;

export const BODY_KIND_ID: Record<CelestialBodyKind, number> = {
  sun: 0,
  moon: 1,
  mars: 2,
  jupiter: 3,
  saturn: 4,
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

const VERTEX_SHADER_WEBGL2 = `#version 300 es
precision highp float;

const vec2 POSITIONS[3] = vec2[3](
  vec2(-1.0, -1.0),
  vec2( 3.0, -1.0),
  vec2(-1.0,  3.0)
);

out vec2 vNdc;

void main() {
  vec2 pos = POSITIONS[gl_VertexID];
  vNdc = pos;
  gl_Position = vec4(pos, 0.0, 1.0);
}
`;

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

// Cassini-inspired procedural Saturn banded atmosphere albedo (linear light space)
vec3 saturnBandAlbedo(vec3 pLocal, float rotAngle) {
  float lat = asin(clamp(pLocal.y, -1.0, 1.0));
  float lon = atan(pLocal.x, pLocal.z) - rotAngle;
  float yNorm = lat / (PI * 0.5);

  // Fine turbulent zonal wave shear along bands
  float wave = noise2(vec2(lon * 3.0, yNorm * 18.0)) * 0.025
             + noise2(vec2(lon * 7.5 + 4.0, yNorm * 38.0)) * 0.011;
  float b = yNorm + wave;

  // Classic pale butterscotch, cream, muted ochre, and polar teal-slate zones
  vec3 eqCream = vec3(0.76, 0.65, 0.44);
  vec3 midGold = vec3(0.62, 0.50, 0.32);
  vec3 warmBand = vec3(0.50, 0.38, 0.23);
  vec3 paleZone = vec3(0.72, 0.63, 0.46);
  vec3 polarTeal = vec3(0.24, 0.29, 0.30);

  float z1 = 0.5 + 0.5 * sin(b * 26.0);
  float z2 = 0.5 + 0.5 * cos(b * 54.0 + 1.1);
  float z3 = 0.5 + 0.5 * sin(b * 11.0 - 0.4);

  vec3 col = mix(midGold, eqCream, smoothstep(0.0, 0.35, 1.0 - abs(b) * 1.4));
  col = mix(col, warmBand, z1 * 0.42 * smoothstep(0.06, 0.42, abs(b)));
  col = mix(col, paleZone, z2 * 0.28);
  col = mix(col, midGold * 0.85, z3 * 0.22);
  // Subtle Cassini northern/southern polar slate-teal cap
  col = mix(col, polarTeal, smoothstep(0.72, 0.96, abs(yNorm)) * 0.72);
  return col;
}

// Saturn ring optical density and icy tint across radial distance r in [1.22, 2.32]
vec4 saturnRingProfile(float ringR) {
  if (ringR < 1.22 || ringR > 2.32) {
    return vec4(0.0);
  }
  // Fine concentric ringlets
  float fine = 0.5 + 0.5 * sin(ringR * 175.0) * 0.45 + 0.5 * cos(ringR * 420.0) * 0.3;

  // C Ring (crepe, translucent) [1.22 .. 1.52]
  float cRing = smoothstep(1.22, 1.27, ringR) * (1.0 - smoothstep(1.49, 1.53, ringR)) * 0.26;
  // B Ring (bright dense icy bands) [1.52 .. 1.93]
  float bRing = smoothstep(1.51, 1.55, ringR) * (1.0 - smoothstep(1.91, 1.94, ringR)) * (0.76 + 0.20 * fine);
  // Cassini Division gap [1.93 .. 2.02]
  // A Ring [2.02 .. 2.32] with Encke Gap at ~2.22
  float aRing = smoothstep(2.01, 2.04, ringR) * (1.0 - smoothstep(2.29, 2.32, ringR)) * (0.56 + 0.16 * fine);
  float enckeGap = 1.0 - exp(-pow((ringR - 2.22) / 0.011, 2.0)) * 0.85;
  aRing *= enckeGap;

  float alpha = clamp(cRing + bRing + aRing, 0.0, 0.94);

  vec3 cCol = vec3(0.32, 0.29, 0.26);
  vec3 bCol = mix(vec3(0.76, 0.68, 0.54), vec3(0.92, 0.86, 0.74), fine);
  vec3 aCol = mix(vec3(0.62, 0.56, 0.46), vec3(0.78, 0.72, 0.62), fine);

  vec3 col = cCol;
  col = mix(col, bCol, smoothstep(1.50, 1.56, ringR));
  col = mix(col, aCol, smoothstep(1.98, 2.05, ringR));
  return vec4(col, alpha);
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

  // --- SATURN (True 3D Ray-Traced Oblate Planet + Ring Plane + Mutual Shadows) ---
  if (uBodyKind == 4) {
    float saturnScale = 0.42;
    vec3 ro = vec3(p / saturnScale, 4.0);
    vec3 rd = vec3(0.0, 0.0, -1.0);
    float oblate = 0.902;

    mat3 viewToPlanet = rotX(uPitch) * rotZ(-uAxialTilt);
    mat3 planetToView = transpose(viewToPlanet);
    vec3 roP = viewToPlanet * ro;
    vec3 rdP = normalize(viewToPlanet * rd);
    vec3 sunP = normalize(viewToPlanet * L);

    vec2 sphHit = intersectOblateSphere(roP, rdP, oblate);
    bool hitSphere = sphHit.x > 0.0;

    // Ring plane intersection (y = 0 in planet space)
    float ringT = -roP.y / (abs(rdP.y) < 1e-5 ? 1e-5 : rdP.y);
    vec3 ringPosP = roP + rdP * ringT;
    float ringR = length(ringPosP.xz);
    vec4 ringData = (ringT > 0.0) ? saturnRingProfile(ringR) : vec4(0.0);
    bool hitRing = ringData.a > 0.005;

    // Planet color
    vec3 planetCol = vec3(0.0);
    float planetAlpha = 0.0;
    if (hitSphere) {
      vec3 hitP = roP + rdP * sphHit.x;
      vec3 nLocal = normalize(vec3(hitP.x, hitP.y / (oblate * oblate), hitP.z));
      vec3 nView = normalize(planetToView * nLocal);
      float nDotV = max(dot(nView, V), 0.0);
      float nDotL = dot(nView, L);

      vec3 albedo = saturnBandAlbedo(normalize(hitP), uRotation);

      // Ring shadow cast onto Saturn's sunlit cloud tops
      float ringShadow = 1.0;
      if (nDotL > -0.05 && abs(sunP.y) > 1e-4) {
        float tShadow = -hitP.y / sunP.y;
        if (tShadow > 0.0) {
          vec3 shadowHit = hitP + sunP * tShadow;
          float shadowRingAlpha = saturnRingProfile(length(shadowHit.xz)).a;
          ringShadow = 1.0 - shadowRingAlpha * 0.78;
        }
      }

      float diffuse = smoothstep(-0.08, 0.14, nDotL) * max(nDotL * 0.90 + 0.10, 0.0);
      float limbDark = mix(0.68, 1.0, pow(nDotV, 0.35));
      vec3 sunlit = albedo * vec3(1.0, 0.97, 0.91) * diffuse * 1.38 * ringShadow * limbDark;
      vec3 ambient = albedo * vec3(0.014, 0.014, 0.022);
      // Warm dusty gold atmospheric rim on sunlit limb
      float fresnel = pow(1.0 - nDotV, 4.2) * smoothstep(-0.18, 0.35, nDotL);
      vec3 limbHaze = vec3(0.76, 0.62, 0.38) * fresnel * 0.32;

      planetCol = sunlit + ambient + limbHaze;
      // Smooth edge AA using ray discriminant grazing angle
      planetAlpha = smoothstep(0.0, 0.06, nDotV);
    }

    // Ring shading (including Saturn's curved shadow cast across the rear rings!)
    vec3 ringCol = vec3(0.0);
    float ringAlpha = 0.0;
    if (hitRing) {
      vec2 shadowHit = intersectOblateSphere(ringPosP + sunP * 0.002, sunP, oblate);
      float inPlanetShadow = (shadowHit.x > 0.0) ? 1.0 : 0.0;
      // Soft penumbra right at the edge of Saturn's shadow cone
      vec3 perp = ringPosP - sunP * dot(ringPosP, sunP);
      float cylDist = length(vec3(perp.x, perp.y / oblate, perp.z));
      float softShadow = 1.0 - inPlanetShadow * (1.0 - smoothstep(0.975, 1.015, cylDist)) * 0.94;

      float ringIllum = (0.36 + 0.64 * abs(sunP.y)) * 1.18 * softShadow;
      ringCol = ringData.rgb * vec3(1.0, 0.96, 0.89) * ringIllum;
      ringAlpha = ringData.a;
    }

    // Depth-ordered premultiplied composition (back ring -> planet -> front ring)
    vec3 combined = vec3(0.0);
    float combinedAlpha = 0.0;
    if (hitRing && (!hitSphere || ringT > sphHit.x)) {
      // Ring is behind planet
      combined = ringCol * ringAlpha;
      combinedAlpha = ringAlpha;
      if (hitSphere) {
        combined = planetCol * planetAlpha + combined * (1.0 - planetAlpha);
        combinedAlpha = planetAlpha + combinedAlpha * (1.0 - planetAlpha);
      }
    } else {
      // Planet first, then front ring composited over planet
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
      fragColor = vec4(0.0);
      return;
    }
    vec3 unpremul = combined / max(combinedAlpha, 1e-4);
    vec3 srgb = pow(acesToneMap(unpremul), vec3(1.0 / 2.2));
    fragColor = vec4(srgb * combinedAlpha, combinedAlpha);
    return;
  }

  // --- SUN, MOON, MARS, JUPITER (Unit / Oblate Sphere + Tailored Atmosphere/Corona) ---
  float planetRadius = (uBodyKind == 0) ? 0.72 : 0.855;
  float oblate = (uBodyKind == 3) ? 0.935 : 1.0;

  mat3 viewToPlanet = rotX(uPitch) * rotZ(-uAxialTilt);
  mat3 planetToView = transpose(viewToPlanet);

  // Rotate NDC into planet's roll plane for oblate radius check (Jupiter)
  vec2 pRolled = (rotZ(-uAxialTilt) * vec3(p, 0.0)).xy;
  vec2 spEllip = vec2(pRolled.x, pRolled.y / oblate) / planetRadius;
  float rEllip = length(spEllip);
  float rCirc = length(p);

  // --- Outer Corona / Atmospheric Halo ---
  vec3 haloColor = vec3(0.0);
  float haloAlpha = 0.0;
  if (uBodyKind == 0) {
    // Volumetric Solar Corona + gentle animated radial streamers
    if (rCirc > planetRadius - pixelSize * 1.5 && rCirc < 1.0) {
      float alt = max(rCirc - planetRadius, 0.0) / (1.0 - planetRadius);
      float ang = atan(p.y, p.x);
      float rays = 0.78 + 0.22 * sin(ang * 7.0 + uTime * 0.35) * cos(ang * 13.0 - uTime * 0.22);
      float chromosphere = exp(-alt * 11.5);
      float corona = exp(-alt * 3.1) * rays * (1.0 - smoothstep(0.15, 1.0, alt));
      float fadeOut = 1.0 - smoothstep(0.75, 1.0, alt);
      float density = (chromosphere * 1.15 + corona * 0.58) * fadeOut;
      vec3 coronaTint = mix(vec3(1.0, 0.28, 0.03), vec3(1.0, 0.82, 0.35), chromosphere);
      haloColor = coronaTint * density * 1.35;
      haloAlpha = clamp(density * 0.92, 0.0, 1.0);
    }
  } else if (uBodyKind == 2 || uBodyKind == 3) {
    // Thin Mars dusty peach limb or Jupiter warm amber-ivory limb
    if (rEllip > 1.0 - pixelSize * 1.5 && rCirc < 1.0) {
      float alt = max(rEllip - 1.0, 0.0) / max((1.0 / planetRadius) - 1.0, 0.05);
      vec2 radialDir = p / max(rCirc, 0.0001);
      float limbSun = dot(vec3(radialDir, 0.16), L);
      float sunEnv = smoothstep(-0.28, 0.42, limbSun);
      float innerRim = exp(-alt * 14.0);
      float outerScatter = exp(-alt * 5.2) * (1.0 - smoothstep(0.12, 1.0, alt));
      float density = (innerRim * 0.55 + outerScatter * 0.18) * (1.0 - smoothstep(0.78, 1.0, alt));
      vec3 atmoTint = (uBodyKind == 2)
        ? mix(vec3(0.72, 0.26, 0.12), vec3(0.96, 0.58, 0.36), innerRim)
        : mix(vec3(0.68, 0.52, 0.34), vec3(0.94, 0.82, 0.64), innerRim);
      float intensity = density * (0.01 + 0.99 * sunEnv);
      haloColor = atmoTint * intensity * 0.62;
      haloAlpha = clamp(intensity * 0.72, 0.0, 1.0);
    }
  }

  float planetMask = 1.0 - smoothstep(1.0 - pixelSize * 1.35, 1.0 + pixelSize * 0.75, rEllip);

  // Compute sphere normal & equirectangular UV uniformly before early return
  vec2 spClamped = spEllip / max(1.0, rEllip);
  float zEllip = sqrt(max(1.0 - dot(spClamped, spClamped), 0.0));
  vec3 nRolled = normalize(vec3(spClamped.x, spClamped.y / oblate, max(zEllip, 1e-4)));
  vec3 N = normalize(rotZ(uAxialTilt) * nRolled);
  vec3 pLocal = normalize(rotX(uPitch) * vec3(spClamped.x, spClamped.y, max(zEllip, 1e-4)));

  // Subtle zonal differential shear for Jupiter's equatorial belts
  float zonalDrift = (uBodyKind == 3) ? sin(pLocal.y * 14.0) * uTime * 0.008 : 0.0;
  vec2 uv = dirToEquirectUV(pLocal, uRotation + zonalDrift);
  vec2 uvDdx = wrapDeriv(dFdx(uv));
  vec2 uvDdy = wrapDeriv(dFdy(uv));

  if (planetMask <= 0.0005) {
    vec3 mappedHalo = pow(acesToneMap(haloColor), vec3(1.0 / 2.2));
    fragColor = vec4(mappedHalo * haloAlpha, haloAlpha);
    return;
  }

  vec3 texSRGB = sampleEquirect(uMainTex, uv, uvDdx, uvDdy).rgb;
  vec3 texLinear = pow(max(texSRGB, vec3(0.0)), vec3(2.2));
  float nDotV = max(dot(N, V), 0.0);
  float nDotL = dot(N, L);

  vec3 planetColor = vec3(0.0);

  if (uBodyKind == 0) {
    // --- SUN: Self-luminous photosphere with convective shimmer & Eddington limb darkening ---
    vec2 uvLayer2 = vec2(fract(uv.x - uTime * 0.0045), clamp(uv.y + sin(uv.x * TWO_PI * 4.0 + uTime * 0.4) * 0.004, 0.001, 0.999));
    vec3 tex2 = pow(max(sampleEquirect(uMainTex, uvLayer2, uvDdx, uvDdy).rgb, vec3(0.0)), vec3(2.2));
    vec3 plasma = mix(texLinear, tex2, 0.32);
    vec3 fallbackSun = vec3(1.2, 0.48, 0.06);
    plasma = mix(fallbackSun, plasma, uTexturesReady);

    // Eddington limb darkening (bright yellow-white core -> deep orange-red limb)
    float mu = clamp(nDotV, 0.0, 1.0);
    vec3 limbDark = vec3(
      0.38 + 0.62 * pow(mu, 0.45),
      0.16 + 0.84 * pow(mu, 0.72),
      0.04 + 0.96 * pow(mu, 1.05)
    );
    float hotSpots = smoothstep(0.45, 0.95, luma(plasma));
    planetColor = plasma * limbDark * 2.15 + vec3(1.0, 0.88, 0.55) * hotSpots * mu * 0.55;
    // Fiery chromospheric rim glow
    planetColor += vec3(1.0, 0.32, 0.04) * pow(1.0 - mu, 3.8) * 0.85;
  } else {
    // --- Relief Normal Perturbation for Moon (strong craters) and Mars (canyons/volcanoes) ---
    vec3 nSurf = N;
    if (uBodyKind == 1 || uBodyKind == 2) {
      vec2 texel = vec2(1.0 / 2048.0, 1.0 / 1024.0);
      float hR = luma(sampleEquirect(uMainTex, vec2(fract(uv.x + texel.x), uv.y), uvDdx, uvDdy).rgb);
      float hL = luma(sampleEquirect(uMainTex, vec2(fract(uv.x - texel.x), uv.y), uvDdx, uvDdy).rgb);
      float hU = luma(sampleEquirect(uMainTex, vec2(uv.x, clamp(uv.y - texel.y, 0.001, 0.999)), uvDdx, uvDdy).rgb);
      float hD = luma(sampleEquirect(uMainTex, vec2(uv.x, clamp(uv.y + texel.y, 0.001, 0.999)), uvDdx, uvDdy).rgb);

      vec3 eastLocal = normalize(vec3(pLocal.z, 0.0, -pLocal.x) + vec3(0.0, 0.0, 1e-4));
      vec3 northLocal = normalize(cross(pLocal, eastLocal));
      vec3 T = normalize(planetToView * eastLocal);
      vec3 B = normalize(planetToView * northLocal);
      float reliefStrength = (uBodyKind == 1) ? 1.15 : 0.95;
      nSurf = normalize(N - T * (hR - hL) * reliefStrength - B * (hU - hD) * reliefStrength);
    }

    float surfNdotL = dot(nSurf, L);

    if (uBodyKind == 1) {
      // --- MOON: Lommel-Seeliger / Oren-Nayar lunar regolith photometry ---
      vec3 lunarBase = mix(vec3(0.18, 0.18, 0.19), texLinear, uTexturesReady);
      // Slight warm-neutral lunar regolith tint
      lunarBase *= vec3(1.02, 1.00, 0.96);
      float lommel = max(surfNdotL, 0.0) / max(max(surfNdotL, 0.0) + nDotV * 0.65 + 0.08, 0.08);
      float shadowEdge = smoothstep(-0.04, 0.08, nDotL);
      vec3 direct = lunarBase * vec3(1.0, 0.99, 0.97) * lommel * shadowEdge * 1.95;
      // Subtle cool Earthshine on lunar night hemisphere
      vec3 earthshine = lunarBase * vec3(0.012, 0.018, 0.032);
      planetColor = direct + earthshine;
    } else if (uBodyKind == 2) {
      // --- MARS: NASA Viking/MRO true-color mapping + thin dusty atmosphere ---
      float g = luma(texSRGB);
      // Map grayscale Martian albedo to dark basalt -> rusty iron-oxide -> ochre dust
      vec3 darkBasalt = vec3(0.10, 0.032, 0.016);
      vec3 rustHighland = vec3(0.46, 0.135, 0.048);
      vec3 ochreDust = vec3(0.76, 0.34, 0.14);
      vec3 marsColor = mix(darkBasalt, rustHighland, smoothstep(0.12, 0.56, g));
      marsColor = mix(marsColor, ochreDust, smoothstep(0.54, 0.92, g));
      // Crisp bright polar CO2/water ice caps
      float polarCap = smoothstep(0.86, 0.95, abs(pLocal.y) + (g - 0.5) * 0.10);
      marsColor = mix(marsColor, vec3(0.88, 0.85, 0.82), polarCap);
      marsColor = mix(vec3(0.38, 0.12, 0.04), marsColor, uTexturesReady);

      float diffuse = smoothstep(-0.07, 0.12, surfNdotL) * max(surfNdotL * 0.92 + 0.08, 0.0);
      vec3 direct = marsColor * vec3(1.0, 0.96, 0.90) * diffuse * 1.48;
      vec3 ambient = marsColor * vec3(0.012, 0.008, 0.014);
      // Delicate dusty salmon-butterscotch Martian limb scatter
      float fresnel = pow(1.0 - nDotV, 3.8) * smoothstep(-0.20, 0.35, nDotL);
      vec3 marsAtmo = vec3(0.86, 0.42, 0.22) * fresnel * 0.48;
      planetColor = direct + ambient + marsAtmo;
    } else {
      // --- JUPITER: Oblate gas giant with deep atmospheric limb darkening ---
      vec3 jupAlbedo = mix(vec3(0.42, 0.32, 0.22), texLinear, uTexturesReady);
      // Slightly enrich ochre/rust belts and ivory zones
      float jl = luma(jupAlbedo);
      jupAlbedo = mix(vec3(jl), jupAlbedo, 1.14) * vec3(1.03, 1.00, 0.96);

      float diffuse = smoothstep(-0.09, 0.16, nDotL) * max(nDotL * 0.88 + 0.12, 0.0);
      float limbDark = mix(0.62, 1.0, pow(nDotV, 0.38));
      vec3 direct = jupAlbedo * vec3(1.0, 0.97, 0.92) * diffuse * 1.38 * limbDark;
      vec3 ambient = jupAlbedo * vec3(0.012, 0.011, 0.018);
      float fresnel = pow(1.0 - nDotV, 4.4) * smoothstep(-0.18, 0.38, nDotL);
      vec3 jupHaze = vec3(0.86, 0.72, 0.52) * fresnel * 0.34;
      planetColor = direct + ambient + jupHaze;
    }
  }

  vec3 linearCombined = mix(haloColor, planetColor + haloColor * (1.0 - planetMask), planetMask);
  float finalAlpha = max(planetMask, haloAlpha);
  vec3 srgb = pow(acesToneMap(linearCombined), vec3(1.0 / 2.2));
  fragColor = vec4(srgb * finalAlpha, finalAlpha);
}
`;

const VERTEX_SHADER_WEBGL1 = `
precision highp float;
attribute vec2 aPos;
varying vec2 vNdc;

void main() {
  vNdc = aPos;
  gl_Position = vec4(aPos, 0.0, 1.0);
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

  if (uBodyKind == 4) {
    float saturnScale = 0.42;
    vec3 ro = vec3(p / saturnScale, 4.0);
    vec3 rd = vec3(0.0, 0.0, -1.0);
    float oblate = 0.902;

    mat3 viewToPlanet = rotX(uPitch) * rotZ(-uAxialTilt);
    mat3 planetToView = rotZ(uAxialTilt) * rotX(-uPitch);
    vec3 roP = viewToPlanet * ro;
    vec3 rdP = normalize(viewToPlanet * rd);
    vec3 sunP = normalize(viewToPlanet * L);

    vec2 sphHit = intersectOblateSphere(roP, rdP, oblate);
    bool hitSphere = sphHit.x > 0.0;
    float ringT = -roP.y / (abs(rdP.y) < 1e-5 ? 1e-5 : rdP.y);
    vec3 ringPosP = roP + rdP * ringT;
    vec4 ringData = (ringT > 0.0) ? saturnRingProfile(length(ringPosP.xz)) : vec4(0.0);
    bool hitRing = ringData.a > 0.005;

    vec3 planetCol = vec3(0.0);
    float planetAlpha = 0.0;
    if (hitSphere) {
      vec3 hitP = roP + rdP * sphHit.x;
      vec3 nView = normalize(planetToView * normalize(vec3(hitP.x, hitP.y / (oblate * oblate), hitP.z)));
      float nDotV = max(dot(nView, V), 0.0);
      float nDotL = dot(nView, L);
      vec3 albedo = saturnBandAlbedo(normalize(hitP), uRotation);
      float ringShadow = 1.0;
      if (nDotL > -0.05 && abs(sunP.y) > 1e-4) {
        float tShadow = -hitP.y / sunP.y;
        if (tShadow > 0.0) {
          ringShadow = 1.0 - saturnRingProfile(length((hitP + sunP * tShadow).xz)).a * 0.78;
        }
      }
      float diffuse = smoothstep(-0.08, 0.14, nDotL) * max(nDotL * 0.90 + 0.10, 0.0);
      planetCol = albedo * vec3(1.0, 0.97, 0.91) * diffuse * 1.38 * ringShadow * mix(0.68, 1.0, pow(nDotV, 0.35)) + albedo * vec3(0.014, 0.014, 0.022);
      planetAlpha = smoothstep(0.0, 0.06, nDotV);
    }

    vec3 ringCol = vec3(0.0);
    float ringAlpha = 0.0;
    if (hitRing) {
      vec2 shadowHit = intersectOblateSphere(ringPosP + sunP * 0.002, sunP, oblate);
      float softShadow = (shadowHit.x > 0.0) ? 0.08 : 1.0;
      ringCol = ringData.rgb * vec3(1.0, 0.96, 0.89) * (0.36 + 0.64 * abs(sunP.y)) * 1.18 * softShadow;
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
      if (hitSphere) { combined = planetCol * planetAlpha; combinedAlpha = planetAlpha; }
      if (hitRing) { combined = ringCol * ringAlpha + combined * (1.0 - ringAlpha); combinedAlpha = ringAlpha + combinedAlpha * (1.0 - ringAlpha); }
    }
    if (combinedAlpha <= 0.001) { gl_FragColor = vec4(0.0); return; }
    vec3 srgb = pow(acesToneMap(combined / max(combinedAlpha, 1e-4)), vec3(1.0 / 2.2));
    gl_FragColor = vec4(srgb * combinedAlpha, combinedAlpha);
    return;
  }

  float planetRadius = (uBodyKind == 0) ? 0.72 : 0.855;
  float oblate = (uBodyKind == 3) ? 0.935 : 1.0;
  vec2 pRolled = (rotZ(-uAxialTilt) * vec3(p, 0.0)).xy;
  vec2 spEllip = vec2(pRolled.x, pRolled.y / oblate) / planetRadius;
  float rEllip = length(spEllip);
  float rCirc = length(p);

  vec3 haloColor = vec3(0.0);
  float haloAlpha = 0.0;
  if (uBodyKind == 0 && rCirc > planetRadius - pixelSize * 1.5 && rCirc < 1.0) {
    float alt = max(rCirc - planetRadius, 0.0) / (1.0 - planetRadius);
    float density = (exp(-alt * 11.5) * 1.15 + exp(-alt * 3.1) * 0.58 * (1.0 - smoothstep(0.15, 1.0, alt))) * (1.0 - smoothstep(0.75, 1.0, alt));
    haloColor = mix(vec3(1.0, 0.28, 0.03), vec3(1.0, 0.82, 0.35), exp(-alt * 11.5)) * density * 1.35;
    haloAlpha = clamp(density * 0.92, 0.0, 1.0);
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

  vec3 texSRGB = texture2D(uMainTex, uv).rgb;
  vec3 texLinear = pow(max(texSRGB, vec3(0.0)), vec3(2.2));
  float nDotV = max(dot(N, V), 0.0);
  float nDotL = dot(N, L);

  vec3 planetColor = vec3(0.0);
  if (uBodyKind == 0) {
    float mu = clamp(nDotV, 0.0, 1.0);
    vec3 limbDark = vec3(0.38 + 0.62 * pow(mu, 0.45), 0.16 + 0.84 * pow(mu, 0.72), 0.04 + 0.96 * pow(mu, 1.05));
    planetColor = mix(vec3(1.2, 0.48, 0.06), texLinear, uTexturesReady) * limbDark * 2.15 + vec3(1.0, 0.32, 0.04) * pow(1.0 - mu, 3.8) * 0.85;
  } else if (uBodyKind == 1) {
    vec3 lunarBase = mix(vec3(0.18, 0.18, 0.19), texLinear, uTexturesReady);
    float lommel = max(nDotL, 0.0) / max(max(nDotL, 0.0) + nDotV * 0.65 + 0.08, 0.08);
    planetColor = lunarBase * lommel * smoothstep(-0.04, 0.08, nDotL) * 1.95 + lunarBase * vec3(0.012, 0.018, 0.032);
  } else if (uBodyKind == 2) {
    float g = luma(texSRGB);
    vec3 marsColor = mix(mix(vec3(0.10, 0.032, 0.016), vec3(0.46, 0.135, 0.048), smoothstep(0.12, 0.56, g)), vec3(0.76, 0.34, 0.14), smoothstep(0.54, 0.92, g));
    marsColor = mix(marsColor, vec3(0.88, 0.85, 0.82), smoothstep(0.86, 0.95, abs(pLocal.y) + (g - 0.5) * 0.10));
    float diffuse = smoothstep(-0.07, 0.12, nDotL) * max(nDotL * 0.92 + 0.08, 0.0);
    planetColor = mix(vec3(0.38, 0.12, 0.04), marsColor, uTexturesReady) * diffuse * 1.48 + vec3(0.86, 0.42, 0.22) * pow(1.0 - nDotV, 3.8) * smoothstep(-0.20, 0.35, nDotL) * 0.48;
  } else {
    vec3 jupAlbedo = mix(vec3(0.42, 0.32, 0.22), texLinear, uTexturesReady);
    float diffuse = smoothstep(-0.09, 0.16, nDotL) * max(nDotL * 0.88 + 0.12, 0.0);
    planetColor = jupAlbedo * diffuse * 1.38 * mix(0.62, 1.0, pow(nDotV, 0.38)) + jupAlbedo * vec3(0.012, 0.011, 0.018);
  }

  vec3 linearCombined = mix(haloColor, planetColor + haloColor * (1.0 - planetMask), planetMask);
  float finalAlpha = max(planetMask, haloAlpha);
  vec3 srgb = pow(acesToneMap(linearCombined), vec3(1.0 / 2.2));
  gl_FragColor = vec4(srgb * finalAlpha, finalAlpha);
}
`;

function compileShader(
  gl: WebGLRenderingContext | WebGL2RenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function createProgram(
  gl: WebGLRenderingContext | WebGL2RenderingContext,
  vertexSource: string,
  fragmentSource: string,
): WebGLProgram | null {
  const vertexShader = compileShader(gl, gl.VERTEX_SHADER, vertexSource);
  const fragmentShader = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource);
  if (!vertexShader || !fragmentShader) {
    if (vertexShader) gl.deleteShader(vertexShader);
    if (fragmentShader) gl.deleteShader(fragmentShader);
    return null;
  }

  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vertexShader);
    gl.deleteShader(fragmentShader);
    return null;
  }

  gl.attachShader(program, vertexShader);
  gl.attachShader(program, fragmentShader);
  gl.linkProgram(program);
  gl.deleteShader(vertexShader);
  gl.deleteShader(fragmentShader);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  return program;
}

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
  const contextOptions: WebGLContextAttributes = {
    alpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: true,
    preserveDrawingBuffer: false,
    powerPreference: "high-performance",
  };

  let isWebGL2 = true;
  let gl: WebGL2RenderingContext | WebGLRenderingContext | null =
    canvas.getContext("webgl2", contextOptions);

  if (!gl) {
    isWebGL2 = false;
    gl =
      canvas.getContext("webgl", contextOptions) ||
      (canvas.getContext(
        "experimental-webgl",
        contextOptions,
      ) as WebGLRenderingContext | null);
  }

  if (!gl) return null;

  const program = createProgram(
    gl,
    isWebGL2 ? VERTEX_SHADER_WEBGL2 : VERTEX_SHADER_WEBGL1,
    isWebGL2 ? FRAGMENT_SHADER_WEBGL2 : FRAGMENT_SHADER_WEBGL1,
  );
  if (!program) return null;

  gl.useProgram(program);

  let quadBuffer: WebGLBuffer | null = null;
  if (!isWebGL2) {
    quadBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW,
    );
    const positionAttr = gl.getAttribLocation(program, "aPos");
    gl.enableVertexAttribArray(positionAttr);
    gl.vertexAttribPointer(positionAttr, 2, gl.FLOAT, false, 0, 0);
  }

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

  const mainTexture = gl.createTexture();
  if (mainTexture) {
    gl.bindTexture(gl.TEXTURE_2D, mainTexture);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array([140, 120, 96, 255]),
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  }

  gl.uniform1i(uniforms.mainTex, 0);

  const anisoExt =
    gl.getExtension("EXT_texture_filter_anisotropic") ||
    gl.getExtension("WEBKIT_EXT_texture_filter_anisotropic") ||
    gl.getExtension("MOZ_EXT_texture_filter_anisotropic");
  const maxAnisotropy = anisoExt
    ? Math.min(
        8,
        (gl.getParameter(anisoExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT) as number) ||
          1,
      )
    : 1;

  let disposed = false;
  let textureLoaded = textureUrl === null;

  if (textureUrl === null) {
    onTexturesReady?.();
  } else {
    const img = new Image();
    img.decoding = "async";
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (disposed || !gl || !mainTexture) return;
      try {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, mainTexture);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          img,
        );
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        if (isWebGL2) {
          gl.generateMipmap(gl.TEXTURE_2D);
          gl.texParameteri(
            gl.TEXTURE_2D,
            gl.TEXTURE_MIN_FILTER,
            gl.LINEAR_MIPMAP_LINEAR,
          );
          if (anisoExt && maxAnisotropy > 1) {
            gl.texParameterf(
              gl.TEXTURE_2D,
              anisoExt.TEXTURE_MAX_ANISOTROPY_EXT,
              maxAnisotropy,
            );
          }
        } else {
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        }
        textureLoaded = true;
        onTexturesReady?.();
      } catch {
        onTextureError?.();
      }
    };
    img.onerror = () => {
      if (disposed) return;
      onTextureError?.();
    };
    img.src = textureUrl;
  }

  const resize = (width: number, height: number) => {
    if (disposed || !gl) return;
    const clampedWidth = Math.max(1, Math.round(width));
    const clampedHeight = Math.max(1, Math.round(height));
    if (canvas.width !== clampedWidth || canvas.height !== clampedHeight) {
      canvas.width = clampedWidth;
      canvas.height = clampedHeight;
    }
    gl.viewport(0, 0, clampedWidth, clampedHeight);
  };

  const render = (params: CelestialRenderParams) => {
    if (disposed || !gl) return;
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
    if (!gl) return;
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
