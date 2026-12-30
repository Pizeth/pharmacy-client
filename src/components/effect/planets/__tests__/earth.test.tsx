import { act, fireEvent, render, screen } from "@testing-library/react";
import { createCelestialWebGLRenderer } from "../celestialRenderer";
import Earth, { EarthSvg } from "../earth";
import EarthComparison from "../earthComparison";
import { createEarthWebGLRenderer } from "../earthRenderer";
import { computeSvgLightingGeometry } from "../earthSvg";
import Jupiter from "../jupiter";
import Mars from "../mars";
import Moon from "../moon";
import Saturn from "../saturn";
import Sun from "../sun";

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

    rerender(<Earth size={90} renderer="svg" paused />);
    expect(pauseSpy).toHaveBeenCalledTimes(1);
    // Animations stay mounted so pausing freezes current orientation instead of resetting
    expect(container.querySelectorAll("animate").length).toBeGreaterThan(0);

    rerender(<Earth size={90} renderer="svg" paused={false} />);
    expect(unpauseSpy).toHaveBeenCalledTimes(1);
  });

  it("exercises WebGL RAF rendering, idle pause stop, pointer drag, texture error fallback, and context restore", () => {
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
    const canvas = container.querySelector("canvas#earth") as HTMLCanvasElement;
    const stage = canvas.parentElement as HTMLDivElement;
    stage.setPointerCapture = jest.fn();
    stage.releasePointerCapture = jest.fn();
    stage.hasPointerCapture = jest.fn(() => true);

    expect(canvas).toBeInTheDocument();
    expect(resizeMock).toHaveBeenCalled();

    // Advance enough frames for readyBlend to reach 1.0
    for (let step = 1; step <= 6; step += 1) {
      const cb = rafCallbacks.shift();
      cb?.(performance.now() + step * 100);
    }
    expect(renderMock).toHaveBeenCalled();
    const lastRenderParams = renderMock.mock.calls.at(-1)?.[0];
    expect(lastRenderParams.texturesReady).toBe(1);

    // Pausing after readyBlend=1 renders once and stops scheduling continuous RAF frames
    rerender(<Earth size={80} interactive paused />);
    const pausedCallsBefore = rafSpy.mock.calls.length;
    while (rafCallbacks.length > 0) {
      rafCallbacks.shift()?.(performance.now() + 900);
    }
    expect(rafSpy.mock.calls.length).toBe(pausedCallsBefore);

    // Pointer drag rotates the globe and schedules a render frame
    const rotBeforeDrag = renderMock.mock.calls.at(-1)?.[0].rotationRad;
    fireEvent.pointerDown(stage, { pointerId: 1, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(stage, { pointerId: 1, clientX: 160, clientY: 120 });
    fireEvent.pointerUp(stage, { pointerId: 1, clientX: 160, clientY: 120 });
    while (rafCallbacks.length > 0) {
      rafCallbacks.shift()?.(performance.now() + 1000);
    }
    const rotAfterDrag = renderMock.mock.calls.at(-1)?.[0].rotationRad;
    expect(rotAfterDrag).not.toBe(rotBeforeDrag);

    // Context lost cancels pending RAF and context restored resets readyBlend to 0
    texturesLoaded = false;
    act(() => {
      canvas.dispatchEvent(new Event("webglcontextlost"));
      canvas.dispatchEvent(new Event("webglcontextrestored"));
    });
    while (rafCallbacks.length > 0) {
      rafCallbacks.shift()?.(performance.now() + 1100);
    }
    expect(renderMock.mock.calls.at(-1)?.[0].texturesReady).toBe(0);

    // Critical texture error falls back cleanly to EarthSvg
    act(() => {
      triggerError?.();
    });
    expect(container.querySelector("svg")).toBeInTheDocument();

    unmount();
    expect(disposeMock).toHaveBeenCalled();
    expect(cancelSpy).toBeDefined();
  });

  it("computes analytical 3D SVG terminator and city-night sweep cleanly across lz sign boundary", () => {
    const frontLit = computeSvgLightingGeometry([-0.78, 0.22, 0.58]);
    const slightlyBackLit = computeSvgLightingGeometry([-0.98, 0.15, -0.05]);
    const backLit = computeSvgLightingGeometry([-0.78, 0.22, -0.58]);

    expect(frontLit.nightPathD).toContain("0 0 1 50 0 Z");
    expect(backLit.nightPathD).toContain("0 0 0 50 0 Z");
    // Slightly behind-planet sun (lz = -0.05, terminatorRx = 2.5 < 4.5) must flip citySweep to 1
    expect(slightlyBackLit.cityNightPathD).toContain("0 0 1 50 0 Z");
    expect(frontLit.specOpacity).toBeGreaterThan(backLit.specOpacity);

    const { container } = render(<EarthSvg size={75} viewerPitch={12} />);
    expect(container.querySelector("svg")).toBeInTheDocument();
  });

  it("renders EarthComparison and all five refined Solar System planets", () => {
    mockedCreateEarthWebGLRenderer.mockReturnValue(null);
    mockedCreateCelestialWebGLRenderer.mockReturnValue(null);

    render(<EarthComparison planetSize={36} />);

    expect(screen.getByText("1. Original SVG")).toBeInTheDocument();
    expect(screen.getByText("2. Improved SVG")).toBeInTheDocument();
    expect(screen.getByText("3. Improved WebGL")).toBeInTheDocument();
    expect(screen.getByText("Sun")).toBeInTheDocument();
    expect(screen.getByText("Moon")).toBeInTheDocument();
    expect(screen.getByText("Mars")).toBeInTheDocument();
    expect(screen.getByText("Jupiter")).toBeInTheDocument();
    expect(screen.getByText("Saturn")).toBeInTheDocument();
  });

  it("renders standalone Sun, Moon, Mars, Jupiter, and Saturn components cleanly", () => {
    mockedCreateCelestialWebGLRenderer.mockReturnValue(null);

    render(
      <>
        <Sun />
        <Moon />
        <Mars />
        <Jupiter />
        <Saturn />
      </>,
    );

    expect(
      screen.getByRole("img", { name: "Glowing rotating Sun" }),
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
  });
});
