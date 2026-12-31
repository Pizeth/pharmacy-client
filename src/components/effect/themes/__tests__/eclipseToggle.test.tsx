import { fireEvent, render, screen } from "@testing-library/react";
import { NotFoundUI } from "@/app/not-found";
import {
  type CelestialRenderParams,
  createCelestialWebGLRenderer,
} from "../../planets/celestialRenderer";
import { createEarthWebGLRenderer } from "../../planets/earthRenderer";
import { createSolarSystemWebGLRenderer } from "../../planets/solarSystemRenderer";
import EclipseThemeToggle from "../EclipseThemeToggle";
import {
  createEclipseVortexController,
  interpolateEclipseBackdropColor,
} from "../eclipseVortex";

jest.mock("../../planets/earthRenderer", () => {
  const actual = jest.requireActual<typeof import("../../planets/earthRenderer")>(
    "../../planets/earthRenderer",
  );
  return {
    ...actual,
    createEarthWebGLRenderer: jest.fn(() => null),
  };
});

jest.mock("../../planets/celestialRenderer", () => {
  const actual = jest.requireActual<
    typeof import("../../planets/celestialRenderer")
  >("../../planets/celestialRenderer");
  return {
    ...actual,
    createCelestialWebGLRenderer: jest.fn(() => null),
  };
});

jest.mock("../../planets/solarSystemRenderer", () => {
  const actual = jest.requireActual<
    typeof import("../../planets/solarSystemRenderer")
  >("../../planets/solarSystemRenderer");
  return {
    ...actual,
    createSolarSystemWebGLRenderer: jest.fn(() => null),
  };
});

jest.mock("../eclipseVortex", () => {
  const actual = jest.requireActual<typeof import("../eclipseVortex")>(
    "../eclipseVortex",
  );
  return {
    ...actual,
    createEclipseVortexController: jest.fn(() => null),
  };
});

const mockedCreateEarthWebGLRenderer = jest.mocked(createEarthWebGLRenderer);
const mockedCreateCelestialWebGLRenderer = jest.mocked(
  createCelestialWebGLRenderer,
);
const mockedCreateSolarSystemWebGLRenderer = jest.mocked(
  createSolarSystemWebGLRenderer,
);
const mockedCreateEclipseVortexController = jest.mocked(
  createEclipseVortexController,
);

function dispatchPointer(target: Element, type: string, clientX: number) {
  fireEvent(
    target,
    new MouseEvent(type, {
      bubbles: true,
      cancelable: true,
      button: 0,
      clientX,
      clientY: 40,
    }),
  );
}

describe("EclipseThemeToggle and 404 integration", () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  it("interpolates eclipse backdrop smoothly from warm daylight through twilight to deep space", () => {
    expect(interpolateEclipseBackdropColor(0)).toBe("rgb(237, 236, 231)");
    expect(interpolateEclipseBackdropColor(0.48)).toBe("rgb(63, 70, 94)");
    expect(interpolateEclipseBackdropColor(1)).toBe("rgb(6, 7, 12)");
  });

  it("rotates the 3D Moon on drag, triggers unified star scatter/pull, and supports click & keyboard", () => {
    const moonFrames: CelestialRenderParams[] = [];
    const transitionTo = jest.fn();

    mockedCreateCelestialWebGLRenderer.mockImplementation(() => ({
      render: (params: CelestialRenderParams) => {
        moonFrames.push(params);
      },
      resize: jest.fn(),
      dispose: jest.fn(),
      isTexturesLoaded: () => true,
    }));

    mockedCreateEclipseVortexController.mockImplementation(() => ({
      transitionTo,
      setProgress: jest.fn(),
      setOrigin: jest.fn(),
      resize: jest.fn(),
      dispose: jest.fn(),
    }));

    const onChange = jest.fn();
    const onProgressChange = jest.fn();

    render(
      <EclipseThemeToggle
        checked={false}
        onChange={onChange}
        onProgressChange={onProgressChange}
        enableViewportEffect
        enableSound={false}
      />,
    );

    const toggleEl = screen.getByRole("switch", {
      name: "Toggle solar eclipse space effect",
    });
    expect(toggleEl).toHaveAttribute("aria-checked", "false");
    expect(moonFrames.length).toBeGreaterThan(0);
    const initialRotation = moonFrames[moonFrames.length - 1].rotationRad;

    // Click toggles from Day -> Eclipse and scatters stars outward
    dispatchPointer(toggleEl, "pointerdown", 40);
    dispatchPointer(toggleEl, "pointerup", 41);
    expect(onChange).toHaveBeenCalledWith(true);
    expect(transitionTo).toHaveBeenCalledWith(
      "toDark",
      expect.any(Number),
      expect.any(Number),
      expect.any(Number),
    );

    // Grab & drag rotates the 3D Moon and updates progress live
    dispatchPointer(toggleEl, "pointerdown", 20);
    dispatchPointer(toggleEl, "pointermove", 110);
    dispatchPointer(toggleEl, "pointerup", 110);
    expect(onProgressChange).toHaveBeenCalledWith(1);
    expect(onChange).toHaveBeenCalledTimes(2);
    const draggedRotation = moonFrames[moonFrames.length - 1].rotationRad;
    expect(draggedRotation).not.toBeCloseTo(initialRotation, 2);

    // Keyboard Space toggles
    fireEvent.keyDown(toggleEl, { key: " " });
    expect(onChange).toHaveBeenCalledTimes(3);
  });

  it("keeps Eclipse mode independent of Solar System and swaps 75% Earth with SolarSystem via separate toggle", () => {
    mockedCreateEarthWebGLRenderer.mockReturnValue(null);
    mockedCreateCelestialWebGLRenderer.mockReturnValue(null);
    mockedCreateSolarSystemWebGLRenderer.mockReturnValue(null);
    mockedCreateEclipseVortexController.mockReturnValue(null);

    render(<NotFoundUI />);

    expect(screen.queryByText("404 — Oh no!!")).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "BACK TO HOME" }),
    ).toBeInTheDocument();

    // Default: Earth/Moon is shown below BACK TO HOME, Solar System is OFF
    expect(
      screen.getByRole("img", { name: "Rotating planet Earth" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("img", { name: "Interactive 3D Solar System overview" }),
    ).not.toBeInTheDocument();

    // Toggling Eclipse dark/daylight does NOT hide Earth
    const eclipseToggle = screen.getByRole("switch", {
      name: "Toggle 404 eclipse dark mode",
    });
    expect(eclipseToggle).toHaveAttribute("aria-checked", "true");
    dispatchPointer(eclipseToggle, "pointerdown", 80);
    dispatchPointer(eclipseToggle, "pointerup", 80);
    expect(eclipseToggle).toHaveAttribute("aria-checked", "false");
    expect(
      screen.getByRole("img", { name: "Rotating planet Earth" }),
    ).toBeInTheDocument();

    // Separate Solar System toggle hides Earth and mounts SolarSystem
    const solarToggle = screen.getByRole("switch", {
      name: "Toggle 3D Solar System view",
    });
    expect(solarToggle).toHaveAttribute("aria-checked", "false");
    fireEvent.click(solarToggle);
    expect(solarToggle).toHaveAttribute("aria-checked", "true");
    expect(
      screen.queryByRole("img", { name: "Rotating planet Earth" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "Interactive 3D Solar System overview" }),
    ).toBeInTheDocument();

    // Toggling Solar System back OFF brings Earth back
    fireEvent.click(solarToggle);
    expect(solarToggle).toHaveAttribute("aria-checked", "false");
    expect(
      screen.getByRole("img", { name: "Rotating planet Earth" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("img", { name: "Interactive 3D Solar System overview" }),
    ).not.toBeInTheDocument();
  });
});
