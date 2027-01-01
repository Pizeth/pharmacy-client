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

  it("supports 3-way mode switch (Default standalone Earth + Reset, fullscreen Moon Orbit, fullscreen Solar System) independently of Eclipse mode", () => {
    mockedCreateEarthWebGLRenderer.mockReturnValue(null);
    mockedCreateCelestialWebGLRenderer.mockReturnValue(null);
    mockedCreateSolarSystemWebGLRenderer.mockReturnValue(null);
    mockedCreateEclipseVortexController.mockReturnValue(null);

    const { container } = render(<NotFoundUI />);

    // Default mode: no "404 — Oh no!!" heading, subtitle IS shown, BACK TO HOME at top-left, standalone Earth + Reset + Shuttle + Gundam
    expect(screen.queryByText("404 — Oh no!!")).not.toBeInTheDocument();
    expect(
      screen.getByText(
        "You’re either misspelling the URL or requesting a page that's no longer here.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "BACK TO HOME" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "Rotating planet Earth" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Reset Earth position and angle" }),
    ).toBeInTheDocument();
    expect(
      container.querySelector('[aria-label="Wandering orbital space shuttle"]'),
    ).toBeInTheDocument();
    expect(
      container.querySelector('[aria-label="Floating Razeth GN-001R Gundam"]'),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("img", {
        name: "Interactive 3D Solar System overview",
      }),
    ).not.toBeInTheDocument();

    const defaultRadio = screen.getByRole("radio", { name: "Default" });
    const moonOrbitRadio = screen.getByRole("radio", { name: "Moon Orbit" });
    const solarSystemRadio = screen.getByRole("radio", {
      name: "Solar System",
    });
    expect(defaultRadio).toHaveAttribute("aria-checked", "true");
    expect(moonOrbitRadio).toHaveAttribute("aria-checked", "false");
    expect(solarSystemRadio).toHaveAttribute("aria-checked", "false");

    // Toggling Eclipse dark/daylight does NOT switch planetary mode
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

    // Switching to Moon Orbit hides subtitle, Reset Earth, Shuttle & Gundam and shows Moon Orbit full-screen
    fireEvent.click(moonOrbitRadio);
    expect(
      screen.getByRole("radio", { name: "Moon Orbit" }),
    ).toHaveAttribute("aria-checked", "true");
    expect(
      screen.queryByText(
        "You’re either misspelling the URL or requesting a page that's no longer here.",
      ),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Reset Earth position and angle" }),
    ).not.toBeInTheDocument();
    expect(
      container.querySelector('[aria-label="Wandering orbital space shuttle"]'),
    ).not.toBeInTheDocument();
    expect(
      container.querySelector('[aria-label="Floating Razeth GN-001R Gundam"]'),
    ).not.toBeInTheDocument();

    // Switching to Solar System hides TV & subtitle and mounts full-screen SolarSystem
    fireEvent.click(screen.getByRole("radio", { name: "Solar System" }));
    expect(
      screen.getByRole("radio", { name: "Solar System" }),
    ).toHaveAttribute("aria-checked", "true");
    expect(
      screen.queryByText(
        "You’re either misspelling the URL or requesting a page that's no longer here.",
      ),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "Interactive 3D Solar System overview" }),
    ).toBeInTheDocument();

    // Switching back to Default restores subtitle, standalone Earth, Reset button, Shuttle & Gundam
    fireEvent.click(screen.getByRole("radio", { name: "Default" }));
    expect(
      screen.getByText(
        "You’re either misspelling the URL or requesting a page that's no longer here.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Reset Earth position and angle" }),
    ).toBeInTheDocument();
    expect(
      container.querySelector('[aria-label="Wandering orbital space shuttle"]'),
    ).toBeInTheDocument();
    expect(
      container.querySelector('[aria-label="Floating Razeth GN-001R Gundam"]'),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("img", {
        name: "Interactive 3D Solar System overview",
      }),
    ).not.toBeInTheDocument();
  });
});
