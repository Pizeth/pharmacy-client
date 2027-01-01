export type WebGLContext = WebGLRenderingContext | WebGL2RenderingContext;

export const FULLSCREEN_VERTEX_SHADER_WEBGL2 = `#version 300 es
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

export const FULLSCREEN_VERTEX_SHADER_WEBGL1 = `
precision highp float;
attribute vec2 aPos;
varying vec2 vNdc;

void main() {
  vNdc = aPos;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

export interface WebGLProgramBundle {
  gl: WebGLContext;
  isWebGL2: boolean;
  program: WebGLProgram;
  quadBuffer: WebGLBuffer | null;
  anisoExt: EXT_texture_filter_anisotropic | null;
  maxAnisotropy: number;
}

export function compileWebGLShader(
  gl: WebGLContext,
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

export function toNullable<T>(value: T | null | undefined): T | null {
  return value ?? null;
}

export function linkWebGLProgram(
  gl: WebGLContext,
  vertexSource: string,
  fragmentSource: string,
): WebGLProgram | null {
  const vertexShader = compileWebGLShader(gl, gl.VERTEX_SHADER, vertexSource);
  const fragmentShader = compileWebGLShader(
    gl,
    gl.FRAGMENT_SHADER,
    fragmentSource,
  );
  if (!vertexShader || !fragmentShader) {
    if (vertexShader) gl.deleteShader(vertexShader);
    if (fragmentShader) gl.deleteShader(fragmentShader);
    return null;
  }

  const program = toNullable(gl.createProgram());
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

/**
 * Initializes a WebGL2 (with WebGL1 fallback) fullscreen-triangle program on a canvas,
 * including anisotropy extension lookup for crisp oblique sphere sampling.
 */
export function initFullscreenWebGLProgram(
  canvas: HTMLCanvasElement,
  fragmentWebGL2: string,
  fragmentWebGL1: string,
): WebGLProgramBundle | null {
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
  let gl: WebGLContext | null = canvas.getContext("webgl2", contextOptions);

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

  const program = linkWebGLProgram(
    gl,
    isWebGL2 ? FULLSCREEN_VERTEX_SHADER_WEBGL2 : FULLSCREEN_VERTEX_SHADER_WEBGL1,
    isWebGL2 ? fragmentWebGL2 : fragmentWebGL1,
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

  const anisoExt =
    gl.getExtension("EXT_texture_filter_anisotropic") ||
    gl.getExtension("WEBKIT_EXT_texture_filter_anisotropic") ||
    gl.getExtension("MOZ_EXT_texture_filter_anisotropic");
  const maxAnisotropy = anisoExt
    ? Math.min(
        16,
        (gl.getParameter(anisoExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT) as number) ||
          1,
      )
    : 1;

  return {
    gl,
    isWebGL2,
    program,
    quadBuffer,
    anisoExt,
    maxAnisotropy,
  };
}

export function createPlaceholderTexture(
  gl: WebGLContext,
  rgba: readonly [number, number, number, number],
): WebGLTexture | null {
  const tex = toNullable(gl.createTexture());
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

export interface UploadTextureOptions {
  bundle: WebGLProgramBundle;
  unit: number;
  targetTex: WebGLTexture | null;
  url: string;
  isDisposed: () => boolean;
  onSuccess: () => void;
  onError: () => void;
}

export function uploadEquirectTexture({
  bundle,
  unit,
  targetTex,
  url,
  isDisposed,
  onSuccess,
  onError,
}: UploadTextureOptions): void {
  const { gl, isWebGL2, anisoExt, maxAnisotropy } = bundle;
  const img = new Image();
  img.decoding = "async";
  img.crossOrigin = "anonymous";
  img.onload = () => {
    if (isDisposed() || !targetTex) return;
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
      onSuccess();
    } catch {
      onError();
    }
  };
  img.onerror = () => {
    if (isDisposed()) return;
    onError();
  };
  img.src = url;
}

export function resizeWebGLCanvas(
  canvas: HTMLCanvasElement,
  gl: WebGLContext,
  width: number,
  height: number,
): void {
  const clampedWidth = Math.max(1, Math.round(width));
  const clampedHeight = Math.max(1, Math.round(height));
  if (canvas.width !== clampedWidth || canvas.height !== clampedHeight) {
    canvas.width = clampedWidth;
    canvas.height = clampedHeight;
  }
  gl.viewport(0, 0, clampedWidth, clampedHeight);
}

const MAX_BACKING_SIDE = 2400;
export const MAX_PLANET_PITCH_RAD = 1.35;
export const PLANET_INERTIA_DECAY = 5.4;
export const PLANET_INERTIA_STOP_EPS = 0.002;

/**
 * Computes crisp canvas backing resolution up to 3x DPR (capped at 2400px) so
 * planets stay sharp even when users zoom in the browser.
 */
export function computePlanetCanvasSide(rect: DOMRect): number {
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const side = Math.round(Math.min(rect.width, rect.height) * dpr);
  return Math.max(1, Math.min(MAX_BACKING_SIDE, side));
}

export interface ProjectedDragDelta {
  dLon: number;
  dPitch: number;
}

/**
 * Projects screen-space pointer movement into a tilted planet's longitude & pitch
 * deltas, scaled 1:1 to the rendered stage radius.
 */
export function projectPlanetDragDelta(
  dx: number,
  dy: number,
  axialTiltDeg: number,
  stageRect: DOMRect | undefined,
): ProjectedDragDelta {
  const minDim = stageRect ? Math.min(stageRect.width, stageRect.height) : 0;
  const radPerPx = minDim > 40 ? 2.4 / minDim : 0.0075;
  const tiltRad = (axialTiltDeg * Math.PI) / 180;
  const cosT = Math.cos(tiltRad);
  const sinT = Math.sin(tiltRad);
  return {
    dLon: (dx * cosT + dy * sinT) * radPerPx,
    dPitch: (-dx * sinT + dy * cosT) * radPerPx * 0.9,
  };
}

export function clampPlanetPitch(pitchRad: number): number {
  return Math.max(-MAX_PLANET_PITCH_RAD, Math.min(MAX_PLANET_PITCH_RAD, pitchRad));
}

export function trySetPointerCapture(target: Element, pointerId: number): void {
  const capture = (target as { setPointerCapture?: (id: number) => void })
    .setPointerCapture;
  if (typeof capture === "function") {
    try {
      capture.call(target, pointerId);
    } catch {
      // Ignore synthetic or unsupported pointer capture errors
    }
  }
}

export function tryReleasePointerCapture(
  target: Element,
  pointerId: number,
): void {
  const hasCapture = (
    target as { hasPointerCapture?: (id: number) => boolean }
  ).hasPointerCapture;
  const releaseCapture = (
    target as { releasePointerCapture?: (id: number) => void }
  ).releasePointerCapture;
  if (
    typeof hasCapture === "function" &&
    typeof releaseCapture === "function" &&
    hasCapture.call(target, pointerId)
  ) {
    try {
      releaseCapture.call(target, pointerId);
    } catch {
      // Ignore synthetic or unsupported pointer release errors
    }
  }
}
