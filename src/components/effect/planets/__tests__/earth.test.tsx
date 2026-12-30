import { render, screen } from "@testing-library/react";
import Earth, { EarthSvg } from "../earth";
import { createEarthWebGLRenderer } from "../earthRenderer";
import { computeSvgLightingGeometry } from "../earthSvg";

jest.mock("../earthRenderer", () => {
  const actual = jest.requireActual<typeof import("../earthRenderer")>(
    "../earthRenderer",
  );
  return {
    ...actual,
    createEarthWebGLRenderer: jest.fn(),
  };
});

const mockedCreateEarthWebGLRenderer = jest.mocked(createEarthWebGLRenderer);

describe("Earth", () => {
  afterEach(() => {
    jest.restoreAllMocks();
    mockedCreateEarthWebGLRenderer.mockReset();
  });

  it("falls back cleanly to the improved SVG + feDisplacementMap globe when WebGL is unavailable", () => {
    mockedCreateEarthWebGLRenderer.mockReturnValue(null);

    const { container } = render(<Earth size={100} />);
    const globe = screen.getByRole("img", { name: "Rotating planet Earth" });

    expect(globe).toBeInTheDocument();
    expect(globe.tagName.toLowerCase()).toBe("svg");
    expect(container.querySelector("canvas#earth")).toBeNull();
    expect(container.querySelector("feDisplacementMap")).toBeInTheDocument();
  });

  it("renders EarthSvg directly when renderer='svg' without initializing WebGL", () => {
    const { container } = render(<Earth size={90} renderer="svg" />);
    const globe = screen.getByRole("img", { name: "Rotating planet Earth" });

    expect(globe.tagName.toLowerCase()).toBe("svg");
    expect(mockedCreateEarthWebGLRenderer).not.toHaveBeenCalled();
    expect(container.querySelectorAll("feDisplacementMap").length).toBeGreaterThan(0);
  });

  it("mounts the WebGL canvas, resizes, renders frames, and disposes cleanly on unmount", () => {
    const renderMock = jest.fn();
    const resizeMock = jest.fn();
    const disposeMock = jest.fn();

    mockedCreateEarthWebGLRenderer.mockImplementation(
      (_canvas, onTexturesReady) => {
        onTexturesReady?.();
        return {
          render: renderMock,
          resize: resizeMock,
          dispose: disposeMock,
          isTexturesLoaded: () => true,
        };
      },
    );

    const rafSpy = jest
      .spyOn(window, "requestAnimationFrame")
      .mockImplementation(() => 42);
    const cancelSpy = jest
      .spyOn(window, "cancelAnimationFrame")
      .mockImplementation(() => undefined);

    const { container, unmount } = render(<Earth size={80} />);
    const canvas = container.querySelector("canvas#earth");

    expect(canvas).toBeInTheDocument();
    expect(resizeMock).toHaveBeenCalled();
    expect(rafSpy).toHaveBeenCalled();

    unmount();

    expect(cancelSpy).toHaveBeenCalledWith(42);
    expect(disposeMock).toHaveBeenCalledTimes(1);
  });

  it("computes analytical 3D SVG terminator and half-vector specular geometry", () => {
    const frontLit = computeSvgLightingGeometry([-0.78, 0.22, 0.58]);
    const backLit = computeSvgLightingGeometry([-0.78, 0.22, -0.58]);

    expect(frontLit.nightPathD).toContain("0 0 1 50 0 Z");
    expect(backLit.nightPathD).toContain("0 0 0 50 0 Z");
    expect(frontLit.specOpacity).toBeGreaterThan(backLit.specOpacity);

    const { container } = render(<EarthSvg size={75} paused />);
    expect(container.querySelector("animate")).toBeNull();
  });

  it("renders all three Earth panels and interactive controls in EarthComparison", async () => {
    mockedCreateEarthWebGLRenderer.mockReturnValue(null);
    const { default: EarthComparison } = await import("../earthComparison");

    render(<EarthComparison planetSize={36} />);

    expect(screen.getByText("1. Original SVG")).toBeInTheDocument();
    expect(screen.getByText("2. Improved SVG")).toBeInTheDocument();
    expect(screen.getByText("3. Improved WebGL")).toBeInTheDocument();
    expect(
      screen.getByRole("slider", { name: "Sun angle in degrees" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("slider", { name: "Axial tilt in degrees" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pause" })).toBeInTheDocument();
  });
});
