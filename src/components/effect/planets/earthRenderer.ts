export const EARTH_TEXTURE_URLS = {
  day: "/static/textures/earth_day_4k.webp",
  clouds: "/static/textures/earth_clouds_2k.webp",
  lights: "/static/textures/earth_lights_2k.webp",
  oceanMask: "/static/textures/earth_ocean_mask_2k.png",
  sphereDisplace: "/static/textures/earth_sphere_displace.svg",
} as const;

export interface EarthRenderParams {
  rotationRad: number;
  cloudRotationRad: number;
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

const FRAGMENT_SHADER_WEBGL2 = `#version 300 es
precision highp float;

in vec2 vNdc;
out vec4 fragColor;

uniform sampler2D uDayTex;
uniform sampler2D uCloudsTex;
uniform sampler2D uLightsTex;
uniform sampler2D uOceanMaskTex;

uniform vec2 uResolution;
uniform float uRotation;
uniform float uCloudRotation;
uniform float uAxialTilt;
uniform float uPitch;
uniform vec3 uSunDir;
uniform float uTexturesReady;

const float PI = 3.14159265359;
const float TWO_PI = 6.28318530718;
const float PLANET_RADIUS = 0.855;

mat3 rotZ(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat3(
    c, -s, 0.0,
    s,  c, 0.0,
    0.0, 0.0, 1.0
  );
}

mat3 rotX(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat3(
    1.0, 0.0, 0.0,
    0.0,  c, -s,
    0.0,  s,  c
  );
}

// Seamless equirectangular sampling with precomputed wrapped derivatives so
// mipmapping never creates a 1px seam across the antimeridian (u = 0 / 1)
// and stays safe inside conditional branches.
vec2 wrapDeriv(vec2 d) {
  d.x -= floor(d.x + 0.5);
  return clamp(d, vec2(-0.08), vec2(0.08));
}

vec4 sampleEquirectGrad(sampler2D tex, vec2 uv, vec2 ddx, vec2 ddy) {
  return textureGrad(tex, uv, ddx, ddy);
}

vec2 dirToEquirectUV(vec3 dir, float lonOffset) {
  float lon = atan(dir.x, dir.z);
  float lat = asin(clamp(dir.y, -1.0, 1.0));
  float u = fract(0.5 + lon / TWO_PI - lonOffset / TWO_PI);
  float v = clamp(0.5 - lat / PI, 0.001, 0.999);
  return vec2(u, v);
}

vec3 acesToneMap(vec3 x) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

float luminance(vec3 c) {
  return dot(c, vec3(0.2126, 0.7152, 0.0722));
}

void main() {
  vec2 p = vNdc;
  float r = length(p);
  float pixelSize = 2.0 / max(min(uResolution.x, uResolution.y), 1.0);

  vec3 L = normalize(uSunDir);
  vec3 V = vec3(0.0, 0.0, 1.0);

  // --- Outer Atmospheric Halo (Rayleigh scattering beyond the horizon) ---
  vec3 haloColor = vec3(0.0);
  float haloAlpha = 0.0;
  if (r > PLANET_RADIUS - pixelSize * 1.5 && r < 1.0) {
    float alt = max(r - PLANET_RADIUS, 0.0) / (1.0 - PLANET_RADIUS);
    vec2 radialDir = p / max(r, 0.0001);
    // Sun illumination along the limb, wrapping gently past the terminator horns
    float limbSun = dot(vec3(radialDir, 0.18), L);
    float sunEnvelope = smoothstep(-0.32, 0.45, limbSun);
    float twilightHorn = exp(-pow((limbSun + 0.04) / 0.24, 2.0));

    float innerRim = exp(-alt * 13.5);
    float outerScatter = exp(-alt * 4.6) * (1.0 - smoothstep(0.10, 1.0, alt));
    float density = (innerRim * 0.66 + outerScatter * 0.24) * (1.0 - smoothstep(0.82, 1.0, alt));

    // Translucent NASA Blue Marble Rayleigh cobalt-periwinkle limb glow
    vec3 rayleighOuter = mix(
      vec3(0.05, 0.16, 0.72),
      vec3(0.24, 0.50, 0.98),
      innerRim
    );
    rayleighOuter = mix(
      rayleighOuter,
      vec3(0.11, 0.24, 0.70),
      twilightHorn * 0.42
    );

    float intensity = density * (0.01 + 0.99 * sunEnvelope);
    haloColor = rayleighOuter * intensity * 0.74;
    haloAlpha = clamp(intensity * 0.82, 0.0, 1.0);
  }

  // Smooth analytical antialiasing at the planet horizon
  float planetMask = 1.0 - smoothstep(
    PLANET_RADIUS - pixelSize * 1.15,
    PLANET_RADIUS + pixelSize * 0.65,
    r
  );

  // Compute sphere normal & UVs uniformly before branching so dFdx/dFdy stay coherent
  vec2 sp = p / PLANET_RADIUS;
  float spLen2 = min(dot(sp, sp), 1.0);
  float z = sqrt(max(1.0 - spLen2, 0.0));
  vec3 N = normalize(vec3(sp, max(z, 1e-4)));

  mat3 viewToPlanet = rotX(uPitch) * rotZ(-uAxialTilt);
  vec3 pLocal = normalize(viewToPlanet * N);

  vec2 uv = dirToEquirectUV(pLocal, uRotation);
  vec2 uvDdx = wrapDeriv(dFdx(uv));
  vec2 uvDdy = wrapDeriv(dFdy(uv));

  vec3 cloudDir = normalize(pLocal + viewToPlanet * (vec3(sp, 0.0) * 0.0075));
  vec2 cloudUV = dirToEquirectUV(cloudDir, uCloudRotation);
  vec2 cloudDdx = wrapDeriv(dFdx(cloudUV));
  vec2 cloudDdy = wrapDeriv(dFdy(cloudUV));

  if (planetMask <= 0.0005) {
    vec3 mappedHalo = pow(acesToneMap(haloColor), vec3(1.0 / 2.2));
    fragColor = vec4(mappedHalo * haloAlpha, haloAlpha);
    return;
  }

  // Sample equirectangular maps with seamless wrapped gradients
  vec3 daySRGB = sampleEquirectGrad(uDayTex, uv, uvDdx, uvDdy).rgb;
  float oceanMask = sampleEquirectGrad(uOceanMaskTex, uv, uvDdx, uvDdy).r;
  float lightsSample = sampleEquirectGrad(uLightsTex, uv, uvDdx, uvDdy).r;

  float cloudDensity = sampleEquirectGrad(uCloudsTex, cloudUV, cloudDdx, cloudDdy).r;
  // Airy NASA Blue Marble cloud feathering: translucent stratocumulus wisps + crisp storm cores
  float cloudAlpha = pow(smoothstep(0.05, 0.92, cloudDensity), 1.15);

  // --- Topographic Shaded Relief on Continents (GTOPO30-inspired) ---
  vec3 Nsurf = N;
  float landMask = 1.0 - oceanMask;
  if (landMask > 0.02) {
    vec2 texel = vec2(1.0 / 2048.0, 1.0 / 1024.0);
    float hR = luminance(sampleEquirectGrad(uDayTex, vec2(fract(uv.x + texel.x), uv.y), uvDdx, uvDdy).rgb);
    float hL = luminance(sampleEquirectGrad(uDayTex, vec2(fract(uv.x - texel.x), uv.y), uvDdx, uvDdy).rgb);
    float hU = luminance(sampleEquirectGrad(uDayTex, vec2(uv.x, clamp(uv.y - texel.y, 0.001, 0.999)), uvDdx, uvDdy).rgb);
    float hD = luminance(sampleEquirectGrad(uDayTex, vec2(uv.x, clamp(uv.y + texel.y, 0.001, 0.999)), uvDdx, uvDdy).rgb);

    // Local tangent basis in planet space mapped back to view space
    vec3 eastLocal = normalize(vec3(pLocal.z, 0.0, -pLocal.x) + vec3(0.0, 0.0, 1e-4));
    vec3 northLocal = normalize(cross(pLocal, eastLocal));
    mat3 planetToView = transpose(viewToPlanet);
    vec3 T = normalize(planetToView * eastLocal);
    vec3 B = normalize(planetToView * northLocal);

    float dx = (hR - hL) * 0.56 * landMask;
    float dy = (hU - hD) * 0.56 * landMask;
    Nsurf = normalize(N - T * dx - B * dy);
  }

  // Convert albedo to linear light space
  vec3 albedo = pow(max(daySRGB, vec3(0.0)), vec3(2.2));

  // If textures are still decoding, show a rich procedural deep-ocean base
  vec3 loadingFallback = vec3(0.007, 0.020, 0.072);
  albedo = mix(loadingFallback, albedo, uTexturesReady);
  oceanMask = mix(1.0, oceanMask, uTexturesReady);
  cloudAlpha *= uTexturesReady;
  lightsSample *= uTexturesReady;

  // --- Physically-Based Sunlight & Terminator ---
  float NdotL = dot(N, L);
  float surfNdotL = dot(Nsurf, L);
  float NdotV = max(dot(N, V), 0.0);

  // Soft realistic solar disk penumbra (~0.5 deg sun + atmospheric refraction)
  float dayDiffuse = smoothstep(-0.08, 0.12, surfNdotL) * max(surfNdotL * 0.92 + 0.08, 0.0);
  // Subtle limb darkening from solar geometry + atmospheric optical thickness
  float sunlitFactor = smoothstep(-0.09, 0.22, NdotL);

  // Deep velvety NASA Blue Marble midnight-sapphire ocean scatter (lifts subtly toward sunlit limb)
  vec3 oceanVolumeScatter = vec3(0.0032, 0.0115, 0.052) * oceanMask;
  // Preserve rich warm desert ochres & deep forest greens without highlight washout
  float landLuma = luminance(albedo);
  vec3 landRich = mix(vec3(landLuma), albedo, 1.12);
  vec3 landAlbedo = landRich * vec3(1.02, 1.00, 0.95);
  vec3 oceanAlbedo = albedo * vec3(0.72, 0.88, 1.04) + oceanVolumeScatter * (0.35 + 0.65 * pow(1.0 - NdotV, 1.5));
  vec3 surfaceAlbedo = mix(landAlbedo, oceanAlbedo, oceanMask);

  // Sun color slightly warm-white at zenith, subtle golden-amber grazing right at sunset
  float sunsetBand = exp(-pow((NdotL - 0.015) / 0.095, 2.0));
  vec3 sunColor = mix(vec3(1.0, 0.985, 0.96), vec3(1.0, 0.64, 0.36), sunsetBand * 0.40);

  // --- Projected Cloud Shadows onto Surface ---
  vec3 sunLocal = normalize(viewToPlanet * L);
  vec3 sunTangent = sunLocal - pLocal * dot(sunLocal, pLocal);
  vec3 shadowDir = normalize(pLocal + sunTangent * 0.0075);
  vec2 shadowUV = dirToEquirectUV(shadowDir, uCloudRotation);
  float cloudShadowRaw = smoothstep(0.14, 0.88, sampleEquirectGrad(uCloudsTex, shadowUV, cloudDdx, cloudDdy).r) * uTexturesReady;
  float cloudShadow = 1.0 - cloudShadowRaw * 0.36 * smoothstep(0.0, 0.35, NdotL);

  // Direct sunlit surface (calibrated exposure keeps Sahara dunes & Himalayan snow detailed)
  vec3 directLight = surfaceAlbedo * sunColor * dayDiffuse * 1.24 * cloudShadow;

  // Faint cool cosmic / starlight ambient so night continents remain faintly tangible
  vec3 ambientNight = surfaceAlbedo * vec3(0.009, 0.016, 0.038) * (1.0 - cloudAlpha * 0.55);

  // --- Ocean Specular Sun Glint (refined orbital sheen, strictly masked to water) ---
  vec3 H = normalize(L + V);
  float NdotH = max(dot(N, H), 0.0);
  float oceanFresnel = 0.03 + 0.97 * pow(1.0 - NdotV, 4.0);
  float specBroad = pow(NdotH, 14.0) * 0.062;
  float specSharp = pow(NdotH, 110.0) * 0.21;
  float oceanSpecGate = oceanMask * smoothstep(0.0, 0.28, NdotL) * (1.0 - cloudAlpha * 0.88);
  vec3 specular = vec3(1.0, 0.96, 0.90) * (specBroad + specSharp) * (0.65 + 0.55 * oceanFresnel) * oceanSpecGate;

  // --- Night Side City Lights (NASA Black Marble) ---
  // Emerge naturally after sunset rather than during bright dusk
  float nightVisibility = 1.0 - smoothstep(-0.22, 0.015, NdotL);
  // Subtle micro-bloom around metropolitan corridors
  vec2 lTexel = vec2(1.0 / 2048.0, 1.0 / 1024.0);
  float lightsBlur = (
    sampleEquirectGrad(uLightsTex, vec2(fract(uv.x + lTexel.x), uv.y), uvDdx, uvDdy).r +
    sampleEquirectGrad(uLightsTex, vec2(fract(uv.x - lTexel.x), uv.y), uvDdx, uvDdy).r +
    sampleEquirectGrad(uLightsTex, vec2(uv.x, clamp(uv.y + lTexel.y, 0.001, 0.999)), uvDdx, uvDdy).r +
    sampleEquirectGrad(uLightsTex, vec2(uv.x, clamp(uv.y - lTexel.y, 0.001, 0.999)), uvDdx, uvDdy).r
  ) * 0.25 * uTexturesReady;

  float cityCore = pow(max(lightsSample, 0.0), 0.95);
  float cityHalo = pow(max(lightsBlur, 0.0), 1.05) * 0.40;
  vec3 cityColor = mix(
    vec3(1.0, 0.48, 0.12), // Warm sodium-vapor amber outskirts
    vec3(1.0, 0.88, 0.62), // Luminous incandescent urban core
    smoothstep(0.22, 0.88, cityCore)
  );
  // Clouds dim crisp point lights while letting a soft diffused amber glow filter through
  float cloudClearance = 1.0 - cloudAlpha * 0.82;
  float diffusedThroughClouds = cityHalo * cloudAlpha * 0.22;
  vec3 cityLights = cityColor * (cityCore * 1.15 * cloudClearance + cityHalo * 0.28 * cloudClearance + diffusedThroughClouds) * nightVisibility;

  // Combine ground + ocean specular + city lights
  vec3 groundColor = directLight + ambientNight + specular + cityLights;

  // --- Cloud Layer Shading (high-altitude sunlight + sunset edge tint) ---
  // Clouds sit ~10km up so they catch sunlight slightly deeper into twilight
  float cloudLit = smoothstep(-0.14, 0.26, NdotL) * max(NdotL * 0.84 + 0.18, 0.0);
  // Subtle cloud-top self-shadowing along sun direction
  vec3 cloudSunStep = normalize(cloudDir + sunTangent * 0.0042);
  float cloudTowardsSun = pow(smoothstep(0.05, 0.92, sampleEquirectGrad(uCloudsTex, dirToEquirectUV(cloudSunStep, uCloudRotation), cloudDdx, cloudDdy).r), 1.15);
  float cloudRelief = clamp(1.0 + (cloudAlpha - cloudTowardsSun) * 0.30, 0.76, 1.15);

  float cloudSunset = exp(-pow((NdotL + 0.015) / 0.095, 2.0));
  vec3 cloudSunTint = mix(vec3(0.99, 0.995, 1.0), vec3(1.0, 0.62, 0.36), cloudSunset * 0.34);
  vec3 cloudNightAmbient = vec3(0.004, 0.007, 0.018);
  vec3 cloudColor = cloudSunTint * cloudLit * cloudRelief * 1.06 + cloudNightAmbient;

  vec3 planetColor = mix(groundColor, cloudColor, cloudAlpha * 0.90);

  // --- Subtle Twilight Atmospheric Band Along Terminator ---
  float twilightMask = exp(-pow((NdotL + 0.02) / 0.085, 2.0)) * (0.65 + 0.35 * (1.0 - NdotV));
  planetColor += vec3(0.32, 0.10, 0.025) * twilightMask * 0.058 * (1.0 - cloudAlpha * 0.40);

  // --- Inner Rayleigh Atmospheric Scattering (NASA Blue Marble translucent aerial haze) ---
  float fresnel = pow(1.0 - NdotV, 3.6);
  float extremeLimb = pow(1.0 - NdotV, 6.2);
  float atmoSunLit = smoothstep(-0.24, 0.36, NdotL);

  // Soft translucent aerial perspective veil across sunlit face, deepening toward horizon
  vec3 rayleighHaze = vec3(0.09, 0.30, 0.90) * (0.018 + 0.38 * fresnel) * atmoSunLit;
  // Photographic cobalt-sky limb glow (continuous with outer halo, no white seam)
  vec3 rayleighRim = vec3(0.22, 0.48, 0.96) * extremeLimb * 0.48 * atmoSunLit;
  // Subtle indigo-cobalt sheen on the twilight limb transition
  float twilightRim = exp(-pow((NdotL + 0.04) / 0.20, 2.0)) * fresnel;
  vec3 terminatorRim = vec3(0.12, 0.26, 0.78) * twilightRim * 0.16;

  planetColor += rayleighHaze + rayleighRim + terminatorRim;

  // Gentle limb darkening only on the extreme dark side edge for spherical weight
  float darkLimb = mix(0.82, 1.0, smoothstep(0.0, 0.35, NdotV));
  planetColor *= mix(darkLimb, 1.0, sunlitFactor);

  // Tone map in linear space and composite smoothly with outer atmospheric halo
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

uniform sampler2D uDayTex;
uniform sampler2D uCloudsTex;
uniform sampler2D uLightsTex;
uniform sampler2D uOceanMaskTex;

uniform vec2 uResolution;
uniform float uRotation;
uniform float uCloudRotation;
uniform float uAxialTilt;
uniform float uPitch;
uniform vec3 uSunDir;
uniform float uTexturesReady;

const float PI = 3.14159265359;
const float TWO_PI = 6.28318530718;
const float PLANET_RADIUS = 0.855;

mat3 rotZ(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat3(c, -s, 0.0, s, c, 0.0, 0.0, 0.0, 1.0);
}

mat3 rotX(float a) {
  float c = cos(a);
  float s = sin(a);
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

void main() {
  vec2 p = vNdc;
  float r = length(p);
  float pixelSize = 2.0 / max(min(uResolution.x, uResolution.y), 1.0);

  vec3 L = normalize(uSunDir);
  vec3 V = vec3(0.0, 0.0, 1.0);

  vec3 haloColor = vec3(0.0);
  float haloAlpha = 0.0;
  if (r > PLANET_RADIUS - pixelSize * 1.5 && r < 1.0) {
    float alt = max(r - PLANET_RADIUS, 0.0) / (1.0 - PLANET_RADIUS);
    vec2 radialDir = p / max(r, 0.0001);
    float limbSun = dot(vec3(radialDir, 0.18), L);
    float sunEnvelope = smoothstep(-0.32, 0.45, limbSun);
    float innerRim = exp(-alt * 13.5);
    float outerScatter = exp(-alt * 4.6) * (1.0 - smoothstep(0.10, 1.0, alt));
    float density = (innerRim * 0.66 + outerScatter * 0.24) * (1.0 - smoothstep(0.82, 1.0, alt));
    vec3 rayleighOuter = mix(vec3(0.05, 0.16, 0.72), vec3(0.24, 0.50, 0.98), innerRim);
    float intensity = density * (0.01 + 0.99 * sunEnvelope);
    haloColor = rayleighOuter * intensity * 0.74;
    haloAlpha = clamp(intensity * 0.82, 0.0, 1.0);
  }

  float planetMask = 1.0 - smoothstep(PLANET_RADIUS - pixelSize * 1.15, PLANET_RADIUS + pixelSize * 0.65, r);
  if (planetMask <= 0.0005) {
    vec3 mappedHalo = pow(acesToneMap(haloColor), vec3(1.0 / 2.2));
    gl_FragColor = vec4(mappedHalo * haloAlpha, haloAlpha);
    return;
  }

  vec2 sp = p / PLANET_RADIUS;
  float z = sqrt(max(1.0 - dot(sp, sp), 0.0));
  vec3 N = normalize(vec3(sp, z));

  mat3 viewToPlanet = rotX(uPitch) * rotZ(-uAxialTilt);
  vec3 pLocal = normalize(viewToPlanet * N);
  vec2 uv = dirToEquirectUV(pLocal, uRotation);

  vec3 daySRGB = texture2D(uDayTex, uv).rgb;
  float oceanMask = mix(1.0, texture2D(uOceanMaskTex, uv).r, uTexturesReady);
  float lightsSample = texture2D(uLightsTex, uv).r * uTexturesReady;

  vec3 cloudDir = normalize(pLocal + viewToPlanet * (vec3(sp, 0.0) * 0.0075));
  vec2 cloudUV = dirToEquirectUV(cloudDir, uCloudRotation);
  float cloudAlpha = pow(smoothstep(0.05, 0.92, texture2D(uCloudsTex, cloudUV).r), 1.15) * uTexturesReady;

  vec3 albedo = mix(vec3(0.007, 0.020, 0.072), pow(max(daySRGB, vec3(0.0)), vec3(2.2)), uTexturesReady);

  float NdotL = dot(N, L);
  float NdotV = max(dot(N, V), 0.0);
  float dayDiffuse = smoothstep(-0.08, 0.12, NdotL) * max(NdotL * 0.92 + 0.08, 0.0);

  vec3 oceanVolumeScatter = vec3(0.0032, 0.0115, 0.052) * oceanMask;
  float landLuma = dot(albedo, vec3(0.2126, 0.7152, 0.0722));
  vec3 landAlbedo = mix(vec3(landLuma), albedo, 1.12) * vec3(1.02, 1.00, 0.95);
  vec3 oceanAlbedo = albedo * vec3(0.72, 0.88, 1.04) + oceanVolumeScatter * (0.35 + 0.65 * pow(1.0 - NdotV, 1.5));
  vec3 surfaceAlbedo = mix(landAlbedo, oceanAlbedo, oceanMask);

  float sunsetBand = exp(-pow((NdotL - 0.015) / 0.095, 2.0));
  vec3 sunColor = mix(vec3(1.0, 0.985, 0.96), vec3(1.0, 0.64, 0.36), sunsetBand * 0.40);

  vec3 sunLocal = normalize(viewToPlanet * L);
  vec3 sunTangent = sunLocal - pLocal * dot(sunLocal, pLocal);
  float cloudShadowRaw = smoothstep(0.14, 0.88, texture2D(uCloudsTex, dirToEquirectUV(normalize(pLocal + sunTangent * 0.0075), uCloudRotation)).r) * uTexturesReady;
  float cloudShadow = 1.0 - cloudShadowRaw * 0.36 * smoothstep(0.0, 0.35, NdotL);

  vec3 directLight = surfaceAlbedo * sunColor * dayDiffuse * 1.24 * cloudShadow;
  vec3 ambientNight = surfaceAlbedo * vec3(0.009, 0.016, 0.038) * (1.0 - cloudAlpha * 0.55);

  vec3 H = normalize(L + V);
  float NdotH = max(dot(N, H), 0.0);
  float oceanSpecGate = oceanMask * smoothstep(0.0, 0.28, NdotL) * (1.0 - cloudAlpha * 0.88);
  vec3 specular = vec3(1.0, 0.96, 0.90) * (pow(NdotH, 14.0) * 0.062 + pow(NdotH, 110.0) * 0.21) * oceanSpecGate;

  float nightVisibility = 1.0 - smoothstep(-0.22, 0.015, NdotL);
  float cityCore = pow(max(lightsSample, 0.0), 0.95);
  vec3 cityColor = mix(vec3(1.0, 0.48, 0.12), vec3(1.0, 0.88, 0.62), smoothstep(0.22, 0.88, cityCore));
  vec3 cityLights = cityColor * cityCore * 1.15 * (1.0 - cloudAlpha * 0.82) * nightVisibility;

  vec3 groundColor = directLight + ambientNight + specular + cityLights;

  float cloudLit = smoothstep(-0.14, 0.26, NdotL) * max(NdotL * 0.84 + 0.18, 0.0);
  float cloudSunset = exp(-pow((NdotL + 0.015) / 0.095, 2.0));
  vec3 cloudColor = mix(vec3(0.99, 0.995, 1.0), vec3(1.0, 0.62, 0.36), cloudSunset * 0.34) * cloudLit * 1.06 + vec3(0.004, 0.007, 0.018);
  vec3 planetColor = mix(groundColor, cloudColor, cloudAlpha * 0.90);

  float fresnel = pow(1.0 - NdotV, 3.6);
  float extremeLimb = pow(1.0 - NdotV, 6.2);
  float atmoSunLit = smoothstep(-0.24, 0.36, NdotL);
  planetColor += vec3(0.09, 0.30, 0.90) * (0.018 + 0.38 * fresnel) * atmoSunLit;
  planetColor += vec3(0.22, 0.48, 0.96) * extremeLimb * 0.48 * atmoSunLit;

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
  const vs = compileShader(gl, gl.VERTEX_SHADER, vertexSource);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource);
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    return null;
  }

  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }

  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  return program;
}

function createPlaceholderTexture(
  gl: WebGLRenderingContext | WebGL2RenderingContext,
  rgba: [number, number, number, number],
): WebGLTexture | null {
  const tex = gl.createTexture();
  if (!tex) return null;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    1,
    1,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    new Uint8Array(rgba),
  );
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  return tex;
}

export interface EarthWebGLController {
  render: (params: EarthRenderParams) => void;
  resize: (width: number, height: number) => void;
  dispose: () => void;
  isTexturesLoaded: () => boolean;
}

export function createEarthWebGLRenderer(
  canvas: HTMLCanvasElement,
  onTexturesReady?: () => void,
  onTextureError?: () => void,
): EarthWebGLController | null {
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
    const aPos = gl.getAttribLocation(program, "aPos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
  }

  const uniforms = {
    dayTex: gl.getUniformLocation(program, "uDayTex"),
    cloudsTex: gl.getUniformLocation(program, "uCloudsTex"),
    lightsTex: gl.getUniformLocation(program, "uLightsTex"),
    oceanMaskTex: gl.getUniformLocation(program, "uOceanMaskTex"),
    resolution: gl.getUniformLocation(program, "uResolution"),
    rotation: gl.getUniformLocation(program, "uRotation"),
    cloudRotation: gl.getUniformLocation(program, "uCloudRotation"),
    axialTilt: gl.getUniformLocation(program, "uAxialTilt"),
    pitch: gl.getUniformLocation(program, "uPitch"),
    sunDir: gl.getUniformLocation(program, "uSunDir"),
    texturesReady: gl.getUniformLocation(program, "uTexturesReady"),
  };

  const textures = {
    day: createPlaceholderTexture(gl, [14, 34, 92, 255]),
    clouds: createPlaceholderTexture(gl, [0, 0, 0, 255]),
    lights: createPlaceholderTexture(gl, [0, 0, 0, 255]),
    oceanMask: createPlaceholderTexture(gl, [255, 255, 255, 255]),
  };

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

  gl.uniform1i(uniforms.dayTex, 0);
  gl.uniform1i(uniforms.cloudsTex, 1);
  gl.uniform1i(uniforms.lightsTex, 2);
  gl.uniform1i(uniforms.oceanMaskTex, 3);

  let disposed = false;
  let settledCount = 0;
  const totalTextures = 4;
  let allLoaded = false;

  const markTextureSettled = () => {
    settledCount += 1;
    if (settledCount >= totalTextures && !allLoaded) {
      allLoaded = true;
      onTexturesReady?.();
    }
  };

  const uploadTexture = (
    unit: number,
    targetTex: WebGLTexture | null,
    url: string,
    critical: boolean,
  ) => {
    const img = new Image();
    img.decoding = "async";
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (disposed || !gl || !targetTex) return;
      try {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, targetTex);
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
        markTextureSettled();
      } catch {
        if (critical) {
          onTextureError?.();
        } else {
          markTextureSettled();
        }
      }
    };
    img.onerror = () => {
      if (disposed) return;
      if (critical) {
        onTextureError?.();
      } else {
        markTextureSettled();
      }
    };
    img.src = url;
  };

  uploadTexture(0, textures.day, EARTH_TEXTURE_URLS.day, true);
  uploadTexture(1, textures.clouds, EARTH_TEXTURE_URLS.clouds, false);
  uploadTexture(2, textures.lights, EARTH_TEXTURE_URLS.lights, false);
  uploadTexture(3, textures.oceanMask, EARTH_TEXTURE_URLS.oceanMask, false);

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

  const render = (params: EarthRenderParams) => {
    if (disposed || !gl) return;
    gl.useProgram(program);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, textures.day);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, textures.clouds);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, textures.lights);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, textures.oceanMask);

    gl.uniform2f(uniforms.resolution, canvas.width, canvas.height);
    gl.uniform1f(uniforms.rotation, params.rotationRad);
    gl.uniform1f(uniforms.cloudRotation, params.cloudRotationRad);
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
    if (textures.day) gl.deleteTexture(textures.day);
    if (textures.clouds) gl.deleteTexture(textures.clouds);
    if (textures.lights) gl.deleteTexture(textures.lights);
    if (textures.oceanMask) gl.deleteTexture(textures.oceanMask);
    if (quadBuffer) gl.deleteBuffer(quadBuffer);
    gl.deleteProgram(program);
  };

  return {
    render,
    resize,
    dispose,
    isTexturesLoaded: () => allLoaded,
  };
}
