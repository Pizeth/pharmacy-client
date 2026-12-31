import { fireEvent, render, screen } from "@testing-library/react";
import { NotFoundUI } from "@/app/not-found";
import { createSolarSystemWebGLRenderer } from "../../planets/solarSystemRenderer";
import EclipseThemeToggle from "../EclipseThemeToggle";
import {
  createEclipseVortexController,
  interpolateEclipseBackdropColor,
} from "../eclipseVortex";

jest.mock("../../planets/solarSystemRenderer", () => {
  const actual = jest.requireActual<
    typeof import("../../planets/solarSystemRenderer")
  >("../../planets/solarSystemRenderer");
  return {
    ...actual,
    createSolarSystemWebGLRenderer: jest.fn(),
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

  it("supports click, keyboard, and drag interactions on EclipseThemeToggle", () => {
    const onChange = jest.fn();
    const onProgressChange = jest.fn();

    render(
      <EclipseThemeToggle
        checked={false}
        onChange={onChange}
        onProgressChange={onProgressChange}
        enableViewportEffect={false}
        enableSound={false}
      />,
    );

    const toggleEl = screen.getByRole("switch", {
      name: "Toggle solar eclipse space effect",
    });
    expect(toggleEl).toHaveAttribute("aria-checked", "false");

    // Click toggles from Day -> Eclipse
    dispatchPointer(toggleEl, "pointerdown", 40);
    dispatchPointer(toggleEl, "pointerup", 41);
    expect(onChange).toHaveBeenCalledWith(true);

    // Drag past midpoint updates progress live and emits true
    dispatchPointer(toggleEl, "pointerdown", 20);
    dispatchPointer(toggleEl, "pointermove", 110);
    dispatchPointer(toggleEl, "pointerup", 110);
    expect(onProgressChange).toHaveBeenCalledWith(1);
    expect(onChange).toHaveBeenCalledTimes(2);

    // Keyboard Space toggles
    fireEvent.keyDown(toggleEl, { key: " " });
    expect(onChange).toHaveBeenCalledTimes(3);
  });

  it("renders TV at top of NotFoundUI and toggles the 404 space and Solar System effect", () => {
    mockedCreateSolarSystemWebGLRenderer.mockReturnValue(null);
    mockedCreateEclipseVortexController.mockReturnValue(null);

    render(<NotFoundUI />);

    expect(screen.getByText("404 — Oh no!!")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "GO BACK HOME" })).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "Interactive 3D Solar System overview" }),
    ).toBeInTheDocument();

    const toggleEl = screen.getByRole("switch", {
      name: "Toggle 404 solar eclipse and 3D Solar System effect",
    });
    expect(toggleEl).toHaveAttribute("aria-checked", "true");

    // Toggle to Daylight Mode (disables Solar System space effect)
    dispatchPointer(toggleEl, "pointerdown", 80);
    dispatchPointer(toggleEl, "pointerup", 80);

    expect(toggleEl).toHaveAttribute("aria-checked", "false");
    expect(
      screen.queryByRole("img", { name: "Interactive 3D Solar System overview" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText("Daylight Mode · Click or Drag to Trigger Eclipse"),
    ).toBeInTheDocument();

    // Toggle back to Eclipse Mode (restores Solar System space effect)
    fireEvent.keyDown(toggleEl, { key: "Enter" });
    expect(toggleEl).toHaveAttribute("aria-checked", "true");
    expect(
      screen.getByRole("img", { name: "Interactive 3D Solar System overview" }),
    ).toBeInTheDocument();
  });
});
