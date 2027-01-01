import { act, fireEvent, render, screen } from "@testing-library/react";
import CelestialBody from "../CelestialBody";
import {
  createCelestialWebGLRenderer,
  PLANET_TEXTURE_URLS,
} from "../celestialRenderer";
import Earth, { EarthSvg } from "../earth";
import EarthMoonSystem from "../EarthMoonSystem";
import { createEarthWebGLRenderer } from "../earthRenderer";
import { computeSvgLightingGeometry } from "../earthSvg";
import Jupiter from "../jupiter";
import {
  LegacyEarth,
  LegacyJupiter,
  LegacyMars,
  LegacyMoon,
  LegacySaturn,
  LegacySun,
} from "../legacy";
import Mars from "../mars";
import Mercury from "../mercury";
import Moon from "../moon";
import Neptune from "../neptune";
import Saturn from "../saturn";
import SolarSystem from "../SolarSystem";
import {
  computeCameraSpaceOrientation,
  computeCameraSpaceSunDirection,
  computeCameraState,
  computeEarthSolarSystemOrientation,
  computeOrbitPoint,
  computeRealTimeEarthView,
  computeSolarDeclinationDeg,
  computeSolarSystemPositions,
  computeSubSolarLongitudeDeg,
  computeTidallyLockedOrientation,
  formatUtcTimestamp,
  J2000_EPOCH_MS,
  SOLAR_SYSTEM_BODIES,
} from "../solarSystemData";
import {
  createSolarSystemWebGLRenderer,
  type SolarSystemRenderParams,
} from "../solarSystemRenderer";
import Sun from "../sun";
import Uranus from "../uranus";
import Venus from "../venus";

jest.mock("../earthRenderer", () => {
  const actual = jest.requireActual<typeof import("../earthRenderer")>(
    "../earthRenderer",
  );
  return {
    ...actual,
    createEarthWebGLRenderer: jest.fn(),
  };
});

jest.mock("../celestialRenderer", () => {
  const actual = jest.requireActual<typeof import("../celestialRenderer")>(
    "../celestialRenderer",
  );
  return {
    ...actual,
    createCelestialWebGLRenderer: jest.fn(),
  };
});

jest.mock("../solarSystemRenderer", () => {
  const actual = jest.requireActual<typeof import("../solarSystemRenderer")>(
    "../solarSystemRenderer",
  );
  return {
    ...actual,
    createSolarSystemWebGLRenderer: jest.fn(),
  };
});

const mockedCreateEarthWebGLRenderer = jest.mocked(createEarthWebGLRenderer);
const mockedCreateCelestialWebGLRenderer = jest.mocked(
  createCelestialWebGLRenderer,
);
const mockedCreateSolarSystemWebGLRenderer = jest.mocked(
  createSolarSystemWebGLRenderer,
);

describe("Earth and Solar System planets", () => {
  afterEach(() => {
    jest.restoreAllMocks();
    mockedCreateEarthWebGLRenderer.mockReset();
    mockedCreateCelestialWebGLRenderer.mockReset();
  });

  it("falls back cleanly to the pure-SVG feDisplacementMap globe when WebGL is unavailable", () => {
    mockedCreateEarthWebGLRenderer.mockReturnValue(null);

    const { container } = render(<Earth size={100} viewerPitch={14} />);
    const globe = screen.getByRole("img", { name: "Rotating planet Earth" });

    expect(globe.tagName.toLowerCase()).toBe("svg");
    expect(container.querySelector("canvas#earth")).toBeNull();
    const feImage = container.querySelector("feImage");
    expect(feImage?.getAttribute("href")).toContain(
      "earth_sphere_displace.svg",
    );
  });

  it("renders EarthSvg directly when renderer='svg' and pauses SMIL animations in place", () => {
    const pauseSpy = jest.fn();
    const unpauseSpy = jest.fn();

    const { container, rerender } = render(
      <Earth size={90} renderer="svg" paused={false} />,
    );
    const svg = container.querySelector("svg") as SVGSVGElement;
    svg.pauseAnimations = pauseSpy;
    svg.unpauseAnimations = unpauseSpy;

    expect(mockedCreateEarthWebGLRenderer).not.toHaveBeenCalled();
    expect(container.querySelectorAll("animate").length).toBeGreaterThan(0);

    // Equirectangular patterns keep y=0 so viewerPitch never wraps Antarctica onto the Arctic
    const pattern = container.querySelector("pattern");
    expect(pattern?.getAttribute("y")).toBe("0");

    rerender(<Earth size={90} renderer="svg" paused />);
    expect(pauseSpy).toHaveBeenCalledTimes(1);
    expect(container.querySelectorAll("animate").length).toBeGreaterThan(0);

    rerender(<Earth size={90} renderer="svg" paused={false} />);
    expect(unpauseSpy).toHaveBeenCalledTimes(1);
  });

  it("exercises Earth WebGL RAF, idle pause, pointer drag, context restore, and immediate dispose on texture error", () => {
    const renderMock = jest.fn();
    const resizeMock = jest.fn();
    const disposeMock = jest.fn();
    let texturesLoaded = true;
    let triggerError: (() => void) | undefined;

    mockedCreateEarthWebGLRenderer.mockImplementation(
      (_canvas, onTexturesReady, onTextureError) => {
        triggerError = onTextureError;
        if (texturesLoaded) {
          onTexturesReady?.();
        }
        return {
          render: renderMock,
          resize: resizeMock,
          dispose: disposeMock,
          isTexturesLoaded: () => texturesLoaded,
        };
      },
    );

    const rafCallbacks: FrameRequestCallback[] = [];
    let rafCounter = 1;
    const rafSpy = jest
      .spyOn(window, "requestAnimationFrame")
      .mockImplementation((callback) => {
        rafCallbacks.push(callback);
        const id = rafCounter;
        rafCounter += 1;
        return id;
      });
    const cancelSpy = jest
      .spyOn(window, "cancelAnimationFrame")
      .mockImplementation(() => undefined);

    const { container, rerender, unmount } = render(
      <Earth size={80} interactive paused={false} />,
    );
    const earthEl = screen.getByRole("img", {
      name: "Rotating planet Earth",
    });
    const earthStage = earthEl.parentElement;
    expect(earthStage).not.toBeNull();
    if (!earthStage) return;
    earthStage.setPointerCapture = jest.fn();
    earthStage.releasePointerCapture = jest.fn();
    earthStage.hasPointerCapture = jest.fn(() => true);

    expect(earthEl).toBeInTheDocument();
    expect(resizeMock).toHaveBeenCalled();

    for (let step = 1; step <= 6; step += 1) {
      const cb = rafCallbacks.shift();
      cb?.(performance.now() + step * 100);
    }
    expect(renderMock).toHaveBeenCalled();
    expect(renderMock.mock.calls.at(-1)?.[0].texturesReady).toBe(1);

    rerender(<Earth size={80} interactive paused />);
    const pausedCallsBefore = rafSpy.mock.calls.length;
    while (rafCallbacks.length > 0) {
      rafCallbacks.shift()?.(performance.now() + 900);
    }
    expect(rafSpy.mock.calls.length).toBe(pausedCallsBefore);

    const rotBeforeDrag = renderMock.mock.calls.at(-1)?.[0].rotationRad;
    fireEvent.pointerDown(earthStage, {
      pointerId: 1,
      clientX: 100,
      clientY: 100,
    });
    fireEvent.pointerMove(earthStage, {
      pointerId: 1,
      clientX: 160,
      clientY: 120,
    });
    fireEvent.pointerUp(earthStage, {
      pointerId: 1,
      clientX: 160,
      clientY: 120,
    });
    rafCallbacks.shift()?.(performance.now() + 1000);
    expect(renderMock.mock.calls.at(-1)?.[0].rotationRad).not.toBe(
      rotBeforeDrag,
    );

    // Incrementing resetToken restores Earth back to its default position and angle
    rerender(<Earth size={80} interactive paused resetToken={1} />);
    rafCallbacks.shift()?.(performance.now() + 1020);
    expect(renderMock.mock.calls.at(-1)?.[0].rotationRad).toBeCloseTo(
      (-22 * Math.PI) / 180,
      3,
    );
    expect(renderMock.mock.calls.at(-1)?.[0].pitchRad).toBeCloseTo(
      (10 * Math.PI) / 180,
      3,
    );

    // Leave a pending RAF queued before context lost so cancelAnimationFrame is exercised
    rerender(<Earth size={80} interactive paused={false} />);
    texturesLoaded = false;
    act(() => {
      earthEl.dispatchEvent(new Event("webglcontextlost"));
      earthEl.dispatchEvent(new Event("webglcontextrestored"));
    });
    expect(cancelSpy).toHaveBeenCalled();

    rafCallbacks.shift()?.(performance.now() + 1100);
    expect(renderMock.mock.calls.at(-1)?.[0].texturesReady).toBe(0);

    // Critical texture error disposes WebGL controller IMMEDIATELY before unmount
    const disposesBeforeError = disposeMock.mock.calls.length;
    act(() => {
      triggerError?.();
    });
    expect(disposeMock.mock.calls.length).toBeGreaterThan(disposesBeforeError);
    expect(container.querySelector("svg")).toBeInTheDocument();

    unmount();
  });

  it("exercises CelestialBody WebGL RAF, pointer drag, context restore, texture error dispose, and textureUrl reset", () => {
    const renderMock = jest.fn();
    const resizeMock = jest.fn();
    const disposeMock = jest.fn();
    let triggerError: (() => void) | undefined;

    mockedCreateCelestialWebGLRenderer.mockImplementation(
      (_canvas, _textureUrl, onTexturesReady, onTextureError) => {
        triggerError = onTextureError;
        onTexturesReady?.();
        return {
          render: renderMock,
          resize: resizeMock,
          dispose: disposeMock,
          isTexturesLoaded: () => true,
        };
      },
    );

    const rafCallbacks: FrameRequestCallback[] = [];
    let rafCounter = 1;
    jest.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      rafCallbacks.push(cb);
      const id = rafCounter;
      rafCounter += 1;
      return id;
    });
    const cancelSpy = jest
      .spyOn(window, "cancelAnimationFrame")
      .mockImplementation(() => undefined);

    const { container, rerender, unmount } = render(
      <CelestialBody
        bodyKind="jupiter"
        textureUrl={PLANET_TEXTURE_URLS.jupiter}
        label="Rotating planet Jupiter"
        canvasId="jupiter"
        interactive
      />,
    );

    const jupiterEl = screen.getByRole("img", {
      name: "Rotating planet Jupiter",
    });
    const jupiterStage = jupiterEl.parentElement;
    expect(jupiterStage).not.toBeNull();
    if (!jupiterStage) return;
    jupiterStage.setPointerCapture = jest.fn();
    jupiterStage.releasePointerCapture = jest.fn();
    jupiterStage.hasPointerCapture = jest.fn(() => true);

    for (let step = 1; step <= 4; step += 1) {
      rafCallbacks.shift()?.(performance.now() + step * 100);
    }
    expect(renderMock).toHaveBeenCalled();

    const rotBeforeDrag = renderMock.mock.calls.at(-1)?.[0].rotationRad;
    fireEvent.pointerDown(jupiterStage, {
      pointerId: 2,
      clientX: 50,
      clientY: 50,
    });
    fireEvent.pointerMove(jupiterStage, {
      pointerId: 2,
      clientX: 110,
      clientY: 70,
    });
    fireEvent.pointerUp(jupiterStage, {
      pointerId: 2,
      clientX: 110,
      clientY: 70,
    });
    rafCallbacks.shift()?.(performance.now() + 600);
    expect(renderMock.mock.calls.at(-1)?.[0].rotationRad).not.toBe(
      rotBeforeDrag,
    );

    act(() => {
      jupiterEl.dispatchEvent(new Event("webglcontextlost"));
      jupiterEl.dispatchEvent(new Event("webglcontextrestored"));
    });
    expect(cancelSpy).toHaveBeenCalled();

    // Error immediately disposes WebGL and falls back to SVG
    const disposesBeforeError = disposeMock.mock.calls.length;
    act(() => {
      triggerError?.();
    });
    expect(disposeMock.mock.calls.length).toBeGreaterThan(disposesBeforeError);
    expect(container.querySelector("svg")).toBeInTheDocument();

    // Changing textureUrl resets fallback state and remounts WebGL cleanly
    rerender(
      <CelestialBody
        bodyKind="mars"
        textureUrl={PLANET_TEXTURE_URLS.mars}
        label="Rotating planet Mars"
        canvasId="mars"
        interactive
      />,
    );
    expect(container.querySelector("canvas#mars")).toBeInTheDocument();

    unmount();
  });

  it("computes analytical 3D SVG terminator and city-night sweep cleanly across lz sign boundary", () => {
    const frontLit = computeSvgLightingGeometry([-0.78, 0.22, 0.58]);
    const slightlyBackLit = computeSvgLightingGeometry([-0.98, 0.15, -0.05]);
    const backLit = computeSvgLightingGeometry([-0.78, 0.22, -0.58]);

    expect(frontLit.nightPathD).toContain("0 0 1 50 0 Z");
    expect(backLit.nightPathD).toContain("0 0 0 50 0 Z");
    expect(slightlyBackLit.cityNightPathD).toContain("0 0 1 50 0 Z");
    expect(frontLit.specOpacity).toBeGreaterThan(backLit.specOpacity);

    const { container } = render(<EarthSvg size={75} viewerPitch={12} />);
    expect(container.querySelector("svg")).toBeInTheDocument();
  });

  it("computes 3D Solar System orbital positions, camera-space orientation, and sunlight cleanly", () => {
    const bodyIds = SOLAR_SYSTEM_BODIES.map((body) => body.id);
    expect(bodyIds).toEqual([
      "sun",
      "mercury",
      "venus",
      "earth",
      "moon",
      "mars",
      "jupiter",
      "saturn",
      "uranus",
      "neptune",
    ]);

    const t0 = computeSolarSystemPositions(0);
    // Advance 30 real days so real-speed orbital displacement is cleanly observable
    const t30d = computeSolarSystemPositions(30 * 86400);
    expect(t0.get("sun")).toEqual([0, 0, 0]);
    expect(t30d.get("earth")).not.toEqual(t0.get("earth"));

    // Moon orbits Earth at its configured local radius
    const earthPos = t30d.get("earth");
    const moonPos = t30d.get("moon");
    expect(earthPos).toBeDefined();
    expect(moonPos).toBeDefined();
    if (earthPos && moonPos) {
      const dist = Math.hypot(
        moonPos[0] - earthPos[0],
        moonPos[1] - earthPos[1],
        moonPos[2] - earthPos[2],
      );
      expect(dist).toBeCloseTo(2.15, 2);
    }

    // Real astronomical sidereal spin & orbital velocities (Venus retrograde, Uranus retrograde via 97.77° IAU tilt)
    const earthDef = SOLAR_SYSTEM_BODIES.find((b) => b.id === "earth");
    const moonDef = SOLAR_SYSTEM_BODIES.find((b) => b.id === "moon");
    const venusDef = SOLAR_SYSTEM_BODIES.find((b) => b.id === "venus");
    const uranusDef = SOLAR_SYSTEM_BODIES.find((b) => b.id === "uranus");
    expect(earthDef?.spinDurationSec).toBeCloseTo(86164.0905, 4);
    expect(earthDef?.orbitalAngularSpeed).toBeCloseTo(
      (Math.PI * 2) / (365.256363 * 86400),
      11,
    );
    expect(moonDef?.axialTiltDeg).toBeCloseTo(1.542, 3);
    expect((venusDef?.spinDurationSec ?? 0) < 0).toBe(true);
    expect(uranusDef?.axialTiltDeg).toBeCloseTo(97.77, 2);
    expect(uranusDef?.spinDurationSec).toBeCloseTo(62064, 0);

    // Ascending node is never double-counted: at angle == ascNodeDeg, body crosses y=0 at exact longitude ascNodeDeg
    const ascDeg = 125.045;
    const nodePt = computeOrbitPoint(10, 5.145, ascDeg, (ascDeg * Math.PI) / 180, [0, 0, 0]);
    expect(nodePt[1]).toBeCloseTo(0, 5);
    expect(nodePt[0]).toBeCloseTo(10 * Math.cos((ascDeg * Math.PI) / 180), 4);
    expect(nodePt[2]).toBeCloseTo(-10 * Math.sin((ascDeg * Math.PI) / 180), 4);

    // Real NASA lunar phase geometry: Full Moon (Dec 24 2026) sits directly on Earth's night side opposite the Sun,
    // New Moon (Dec 9 2026) sits toward the Sun, and Last Quarter (Dec 30 2026) sits at ~90° quadrature
    const moonSunDotAt = (epochMs: number) => {
      const pos = computeSolarSystemPositions((epochMs - J2000_EPOCH_MS) / 1000);
      const e = pos.get("earth") ?? [0, 0, 0];
      const m = pos.get("moon") ?? [0, 0, 0];
      const toMoon = [m[0] - e[0], m[1] - e[1], m[2] - e[2]];
      const toSun = [-e[0], -e[1], -e[2]];
      const mLen = Math.hypot(toMoon[0], toMoon[1], toMoon[2]);
      const sLen = Math.hypot(toSun[0], toSun[1], toSun[2]);
      return (
        (toMoon[0] * toSun[0] + toMoon[1] * toSun[1] + toMoon[2] * toSun[2]) /
        (mLen * sLen)
      );
    };
    expect(moonSunDotAt(Date.UTC(2026, 11, 24, 1, 28, 0))).toBeLessThan(-0.95);
    expect(moonSunDotAt(Date.UTC(2026, 11, 9, 0, 52, 0))).toBeGreaterThan(0.95);
    expect(Math.abs(moonSunDotAt(Date.UTC(2026, 11, 30, 18, 59, 0)))).toBeLessThan(0.18);

    // Moon tidal lock keeps Near Side (0° meridian) pointing directly at Earth's center
    const frontCam = computeCameraState([0, 0, 0], 0, 0, 50);
    const tidalRight = computeTidallyLockedOrientation([2.15, 0, 0], [0, 0, 0], 0, frontCam);
    expect(tidalRight.rotationRad).toBeCloseTo(-Math.PI / 2, 4);

    // Real-time UTC solar longitude, seasonal declination, and timestamp formatting
    expect(computeSubSolarLongitudeDeg(Date.UTC(2026, 5, 21, 12, 0, 0))).toBeCloseTo(0, 4);
    expect(computeSubSolarLongitudeDeg(Date.UTC(2026, 5, 21, 5, 0, 0))).toBeCloseTo(105, 4);
    expect(computeSubSolarLongitudeDeg(Date.UTC(2026, 5, 21, 18, 0, 0))).toBeCloseTo(-90, 4);
    expect(computeSolarDeclinationDeg(Date.UTC(2026, 11, 21, 12, 0, 0))).toBeLessThan(-22.5);
    expect(computeSolarDeclinationDeg(Date.UTC(2026, 5, 21, 12, 0, 0))).toBeGreaterThan(22.5);
    expect(formatUtcTimestamp(Date.UTC(2026, 11, 31, 13, 45, 0))).toBe(
      "2026-12-31 13:45 UTC",
    );

    const liveView = computeRealTimeEarthView(Date.UTC(2026, 11, 31, 12, 0, 0));
    expect(liveView.subSolarLonDeg).toBeCloseTo(0, 4);
    expect(liveView.initialLongitudeDeg).toBeCloseTo(48, 4);
    expect(Math.hypot(...liveView.sunDirection)).toBeCloseTo(1, 5);

    // Identity camera preserves axial tilt & spin; opposite camera flips to opposite hemisphere
    const backCam = computeCameraState([0, 0, 0], Math.PI, 0, 50);
    const frontOrient = computeCameraSpaceOrientation(0.4, 0.7, frontCam);
    const backOrient = computeCameraSpaceOrientation(0.4, 0.7, backCam);
    expect(frontOrient.axialTiltRad).toBeCloseTo(0.4, 4);
    expect(frontOrient.pitchRad).toBeCloseTo(0, 4);
    expect(frontOrient.rotationRad).toBeCloseTo(0.7, 4);
    expect(backOrient.axialTiltRad).toBeCloseTo(-0.4, 4);
    expect(Math.abs(backOrient.rotationRad - frontOrient.rotationRad)).toBeGreaterThan(2.5);

    // Solar System Earth orientation matches UTC rotation difference over 6 hours (90 degrees)
    const orientNoon = computeEarthSolarSystemOrientation(
      [0, 0, -24.5],
      [0, 0, 0],
      Date.UTC(2026, 11, 31, 12, 0, 0),
      (23.44 * Math.PI) / 180,
      frontCam,
    );
    const orientEvening = computeEarthSolarSystemOrientation(
      [0, 0, -24.5],
      [0, 0, 0],
      Date.UTC(2026, 11, 31, 18, 0, 0),
      (23.44 * Math.PI) / 180,
      frontCam,
    );
    expect(
      Math.abs(orientEvening.rotationRad - orientNoon.rotationRad),
    ).toBeCloseTo(Math.PI / 2, 2);

    // Sun direction points from a body at (+10, 0, 0) toward the Sun at (0, 0, 0) => (-1, 0, 0)
    const sunDir = computeCameraSpaceSunDirection([10, 0, 0], [0, 0, 0], frontCam);
    expect(sunDir[0]).toBeCloseTo(-1, 4);
    expect(sunDir[1]).toBeCloseTo(0, 4);
    expect(sunDir[2]).toBeCloseTo(0, 4);
  });

  it("aligns standalone Earth to current UTC day/night terminator when realTimeUtc is enabled", () => {
    const fixedEpoch = Date.UTC(2026, 11, 31, 5, 0, 0);
    jest.spyOn(Date, "now").mockReturnValue(fixedEpoch);

    const renderMock = jest.fn();
    mockedCreateEarthWebGLRenderer.mockImplementation(
      (_canvas, onTexturesReady) => {
        onTexturesReady?.();
        return {
          render: renderMock,
          resize: jest.fn(),
          dispose: jest.fn(),
          isTexturesLoaded: () => true,
        };
      },
    );

    const rafCallbacks: FrameRequestCallback[] = [];
    jest.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      rafCallbacks.push(cb);
      return rafCallbacks.length;
    });
    jest
      .spyOn(window, "cancelAnimationFrame")
      .mockImplementation(() => undefined);

    const expectedView = computeRealTimeEarthView(fixedEpoch, 23.44, 10);
    const { unmount } = render(<Earth size={75} interactive realTimeUtc />);

    const firstCb = rafCallbacks.shift();
    act(() => {
      firstCb?.(performance.now() + 16);
    });

    expect(renderMock).toHaveBeenCalled();
    const lastRender = renderMock.mock.calls.at(-1)?.[0];
    expect(lastRender.sunDirection[0]).toBeCloseTo(
      expectedView.sunDirection[0],
      3,
    );
    expect(lastRender.sunDirection[1]).toBeCloseTo(
      expectedView.sunDirection[1],
      3,
    );
    expect(lastRender.sunDirection[2]).toBeCloseTo(
      expectedView.sunDirection[2],
      3,
    );
    expect(lastRender.rotationRad).toBeCloseTo(
      (-expectedView.initialLongitudeDeg * Math.PI) / 180,
      3,
    );

    unmount();
  });

  it("supports zoom in/out, manual 360-degree rotation, real-time 1x UTC speed, planet focus, and excludes EarthSvg from SolarSystem", () => {
    const renderedFrames: SolarSystemRenderParams[] = [];
    const dispose = jest.fn();
    const resize = jest.fn();

    mockedCreateSolarSystemWebGLRenderer.mockImplementation(() => ({
      render: (params: SolarSystemRenderParams) => {
        renderedFrames.push(params);
        return {
          positions: computeSolarSystemPositions(
            (params.simEpochMs - J2000_EPOCH_MS) / 1000,
          ),
          projectedBodies: [],
        };
      },
      resize,
      dispose,
    }));

    const rafCallbacks: FrameRequestCallback[] = [];
    const rafSpy = jest
      .spyOn(window, "requestAnimationFrame")
      .mockImplementation((cb) => {
        rafCallbacks.push(cb);
        return rafCallbacks.length;
      });
    const cancelSpy = jest
      .spyOn(window, "cancelAnimationFrame")
      .mockImplementation(() => undefined);

    const flushFrame = (timeMs: number) => {
      const cb = rafCallbacks.shift();
      if (cb) {
        act(() => {
          cb(timeMs);
        });
      }
    };

    try {
      const beforeRenderMs = Date.now();
      const { unmount } = render(<SolarSystem />);

      expect(screen.getByText("Interactive 3D Solar System")).toBeInTheDocument();
      expect(screen.queryByText("1. Improved Pure SVG")).not.toBeInTheDocument();
      expect(
        screen.getByRole("button", {
          name: "Change orbital speed, currently 1x real time",
        }),
      ).toHaveTextContent("1× Real");

      flushFrame(100);
      expect(renderedFrames.length).toBeGreaterThan(0);
      const initialFrame = renderedFrames[renderedFrames.length - 1];
      expect(initialFrame.simEpochMs).toBeGreaterThanOrEqual(beforeRenderMs - 1000);
      const initialCam = initialFrame.camera;

      // Cycling speed advances to 1K× time warp
      fireEvent.click(
        screen.getByRole("button", {
          name: "Change orbital speed, currently 1x real time",
        }),
      );
      expect(
        screen.getByRole("button", {
          name: "Change orbital speed, currently 1000x speed",
        }),
      ).toHaveTextContent("1K×");

      // Manual drag rotates camera yaw & pitch
      const canvasEl = screen.getByRole("img", {
        name: "Interactive 3D Solar System canvas",
      });
      const stageEl = canvasEl.parentElement;
      expect(stageEl).not.toBeNull();
      if (!stageEl) return;

      fireEvent.pointerDown(stageEl, {
        pointerId: 1,
        pointerType: "mouse",
        button: 0,
        clientX: 300,
        clientY: 200,
      });
      fireEvent.pointerMove(stageEl, {
        pointerId: 1,
        pointerType: "mouse",
        clientX: 390,
        clientY: 250,
      });
      fireEvent.pointerUp(stageEl, {
        pointerId: 1,
        pointerType: "mouse",
        clientX: 390,
        clientY: 250,
      });
      flushFrame(180);

      const rotatedCam = renderedFrames[renderedFrames.length - 1].camera;
      expect(rotatedCam.yawRad).not.toBeCloseTo(initialCam.yawRad, 3);
      expect(rotatedCam.pitchRad).not.toBeCloseTo(initialCam.pitchRad, 3);

      // Zoom in and zoom out buttons change camera distance
      fireEvent.click(screen.getByRole("button", { name: "Zoom in" }));
      flushFrame(260);
      const zoomedInDist =
        renderedFrames[renderedFrames.length - 1].camera.distance;
      expect(zoomedInDist).toBeLessThan(rotatedCam.distance);

      fireEvent.click(screen.getByRole("button", { name: "Zoom out" }));
      fireEvent.click(screen.getByRole("button", { name: "Zoom out" }));
      flushFrame(340);
      const zoomedOutDist =
        renderedFrames[renderedFrames.length - 1].camera.distance;
      expect(zoomedOutDist).toBeGreaterThan(zoomedInDist);

      // Focus Saturn pill switches HUD and orbits/labels toggles work
      fireEvent.click(screen.getAllByRole("button", { name: "Saturn" })[0]);
      expect(screen.getByRole("heading", { name: "Saturn" })).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "Hide orbit lines" }));
      flushFrame(420);
      expect(renderedFrames[renderedFrames.length - 1].showOrbits).toBe(false);

      fireEvent.click(
        screen.getByRole("button", { name: "Reset Solar System camera view" }),
      );
      expect(screen.getByText("Interactive 3D Solar System")).toBeInTheDocument();
      expect(
        screen.getByRole("button", {
          name: "Change orbital speed, currently 1x real time",
        }),
      ).toHaveTextContent("1× Real");

      unmount();
      expect(dispose).toHaveBeenCalledTimes(1);
    } finally {
      rafSpy.mockRestore();
      cancelSpy.mockRestore();
    }
  });

  it("falls back cleanly when SolarSystem WebGL is unavailable", () => {
    mockedCreateSolarSystemWebGLRenderer.mockReturnValue(null);
    render(<SolarSystem />);
    expect(
      screen.getByRole("img", { name: "Interactive 3D Solar System overview" }),
    ).toBeInTheDocument();
  });

  it("renders transparent zoomable EarthMoonSystem at 1K speed with Moon focus and WebGL fallback", () => {
    const renderedFrames: SolarSystemRenderParams[] = [];
    const dispose = jest.fn();

    mockedCreateSolarSystemWebGLRenderer.mockImplementation(
      (_canvas, _onReady, options) => {
        expect(options).toEqual({
          scene: "earth-moon",
          transparentBackground: true,
        });
        return {
          render: (params: SolarSystemRenderParams) => {
            renderedFrames.push(params);
            return {
              positions: new Map([
                ["earth", [0, 0, 0] as const],
                ["moon", [2.15, 0, 0] as const],
              ]),
              projectedBodies: [],
            };
          },
          resize: jest.fn(),
          dispose,
        };
      },
    );

    const rafCallbacks: FrameRequestCallback[] = [];
    const rafSpy = jest
      .spyOn(window, "requestAnimationFrame")
      .mockImplementation((cb) => {
        rafCallbacks.push(cb);
        return rafCallbacks.length;
      });
    const cancelSpy = jest
      .spyOn(window, "cancelAnimationFrame")
      .mockImplementation(() => undefined);

    const flushFrame = (timeMs: number) => {
      const cb = rafCallbacks.shift();
      if (cb) {
        act(() => {
          cb(timeMs);
        });
      }
    };

    try {
      const { unmount } = render(<EarthMoonSystem isDark />);
      flushFrame(100);
      flushFrame(150);
      expect(renderedFrames.length).toBeGreaterThanOrEqual(2);
      // 1000x speed advances simEpochMs ~50s over a 50ms frame
      const deltaEpochMs =
        renderedFrames[1].simEpochMs - renderedFrames[0].simEpochMs;
      expect(deltaEpochMs).toBeGreaterThan(20000);

      const distBeforeZoom = renderedFrames[1].camera.distance;
      fireEvent.click(
        screen.getByRole("button", { name: "Zoom in Earth and Moon" }),
      );
      flushFrame(220);
      expect(
        renderedFrames[renderedFrames.length - 1].camera.distance,
      ).toBeLessThan(distBeforeZoom);

      fireEvent.click(screen.getByRole("button", { name: "Focus Moon" }));
      flushFrame(290);
      expect(renderedFrames[renderedFrames.length - 1].focusedId).toBe("moon");

      fireEvent.click(
        screen.getByRole("button", { name: "Reset Earth and Moon view" }),
      );
      flushFrame(360);
      expect(renderedFrames[renderedFrames.length - 1].focusedId).toBe("earth");

      unmount();
      expect(dispose).toHaveBeenCalledTimes(1);
    } finally {
      rafSpy.mockRestore();
      cancelSpy.mockRestore();
    }

    // Fallback renders Earth cleanly when WebGL is unavailable
    mockedCreateSolarSystemWebGLRenderer.mockReturnValue(null);
    mockedCreateEarthWebGLRenderer.mockReturnValue(null);
    render(<EarthMoonSystem isDark={false} />);
    expect(
      screen.getByRole("img", { name: "Rotating planet Earth" }),
    ).toBeInTheDocument();
  });

  it("renders standalone complete Solar System planets and preserved legacy SVG planets cleanly", () => {
    mockedCreateCelestialWebGLRenderer.mockReturnValue(null);

    render(
      <>
        <Sun />
        <Mercury />
        <Venus />
        <Moon />
        <Mars />
        <Jupiter />
        <Saturn />
        <Uranus />
        <Neptune />
        <LegacyEarth />
        <LegacySun />
        <LegacyMoon />
        <LegacyMars />
        <LegacyJupiter />
        <LegacySaturn />
      </>,
    );

    expect(
      screen.getByRole("img", { name: "Glowing rotating Sun" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "Rotating cratered planet Mercury" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "Rotating cloud-shrouded planet Venus" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "Rotating cratered Moon" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "Rotating planet Mars" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "Rotating planet Jupiter" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "Rotating ringed planet Saturn" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "Rotating ringed ice giant Uranus" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "Rotating ice giant planet Neptune" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "Legacy SVG Earth" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "Legacy CSS Saturn" }),
    ).toBeInTheDocument();
  });
});
