import { act, fireEvent, render, screen } from "@testing-library/react";
import CelestialBody from "../CelestialBody";
import {
  createCelestialWebGLRenderer,
  PLANET_TEXTURE_URLS,
} from "../celestialRenderer";
import Earth, { EarthSvg } from "../earth";
import EarthComparison from "../earthComparison";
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

const mockedCreateEarthWebGLRenderer = jest.mocked(createEarthWebGLRenderer);
const mockedCreateCelestialWebGLRenderer = jest.mocked(
  createCelestialWebGLRenderer,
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

  it("lazily mounts and unmounts full-view Solar System planets via IntersectionObserver", () => {
    mockedCreateEarthWebGLRenderer.mockReturnValue(null);
    mockedCreateCelestialWebGLRenderer.mockReturnValue(null);

    const observerCallbacks = new Map<Element, IntersectionObserverCallback>();
    const originalIO = global.IntersectionObserver;
    class MockIntersectionObserver {
      private callback: IntersectionObserverCallback;
      private targets = new Set<Element>();
      constructor(callback: IntersectionObserverCallback) {
        this.callback = callback;
      }
      observe(target: Element) {
        this.targets.add(target);
        observerCallbacks.set(target, this.callback);
      }
      disconnect() {
        for (const target of this.targets) {
          observerCallbacks.delete(target);
        }
        this.targets.clear();
      }
      unobserve(target: Element) {
        this.targets.delete(target);
        observerCallbacks.delete(target);
      }
    }
    global.IntersectionObserver =
      MockIntersectionObserver as unknown as typeof IntersectionObserver;

    try {
      const { container } = render(<EarthComparison planetSize={46} />);

      expect(screen.queryByText("1. Original SVG")).not.toBeInTheDocument();
      expect(screen.getByText("1. Improved Pure SVG")).toBeInTheDocument();
      expect(screen.getByText("2. Improved WebGL")).toBeInTheDocument();

      // Eager Sun is mounted immediately, while offscreen Neptune waits for intersection
      expect(
        screen.getByRole("img", { name: "Glowing rotating Sun" }),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole("img", { name: "Rotating ice giant planet Neptune" }),
      ).not.toBeInTheDocument();

      const neptuneSection = container.querySelector("#planet-neptune");
      expect(neptuneSection).not.toBeNull();
      if (!neptuneSection) return;
      const notifyNeptune = observerCallbacks.get(neptuneSection);
      expect(notifyNeptune).toBeDefined();

      act(() => {
        notifyNeptune?.(
          [
            {
              isIntersecting: true,
              target: neptuneSection,
            } as IntersectionObserverEntry,
          ],
          {} as IntersectionObserver,
        );
      });
      expect(
        screen.getByRole("img", { name: "Rotating ice giant planet Neptune" }),
      ).toBeInTheDocument();

      act(() => {
        notifyNeptune?.(
          [
            {
              isIntersecting: false,
              target: neptuneSection,
            } as IntersectionObserverEntry,
          ],
          {} as IntersectionObserver,
        );
      });
      expect(
        screen.queryByRole("img", { name: "Rotating ice giant planet Neptune" }),
      ).not.toBeInTheDocument();
    } finally {
      global.IntersectionObserver = originalIO;
    }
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
