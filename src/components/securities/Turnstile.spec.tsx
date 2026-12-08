import { act, render } from "@testing-library/react";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import { useEffect } from "react";
import { Turnstile } from "./Turnstile";

let mockMode: "light" | "dark" = "light";
jest.mock("@mui/material/styles", () => ({
  ...jest.requireActual("@mui/material/styles"),
  useColorScheme: () => ({ mode: mockMode }),
}));

jest.mock("next/script", () => ({
  __esModule: true,
  default: function MockScript({ onReady }: { onReady: () => void }) {
    useEffect(onReady, []);
    return null;
  },
}));

const theme = createTheme({ cssVariables: true });

afterEach(() => {
  delete window.turnstile;
  mockMode = "light";
  jest.useRealTimers();
});

it("renders when the widget API becomes available after the script load event", () => {
  jest.useFakeTimers();
  render(
    <ThemeProvider theme={theme}>
      <Turnstile siteKey="test-site-key" onSuccess={jest.fn()} />
    </ThemeProvider>,
  );
  const renderWidget = jest.fn(() => "widget");
  window.turnstile = { render: renderWidget, reset: jest.fn(), remove: jest.fn() };
  act(() => { jest.advanceTimersByTime(50); });
  expect(renderWidget).toHaveBeenCalledTimes(1);
});

it("verifies only on a token, preserves the widget on theme change, and ignores removed callbacks", () => {
  const api = {
    render: jest.fn((_element: HTMLElement, _options: object) => "widget"),
    reset: jest.fn(),
    remove: jest.fn(),
  };
  window.turnstile = api;
  const accept = jest.fn();
  const expire = jest.fn();
  const widget = (resetVersion: number) => (
    <ThemeProvider theme={theme}>
      <Turnstile siteKey="test-site-key" onSuccess={accept} onExpire={expire} resetVersion={resetVersion} />
    </ThemeProvider>
  );
  const { rerender, container } = render(widget(0));
  mockMode = "dark";
  rerender(widget(0));
  expect(api.render).toHaveBeenCalledTimes(2);
  expect(api.render.mock.calls[1][1]).toMatchObject({ theme: "dark" });
  expect(api.reset).not.toHaveBeenCalled();
  expire.mockClear();

  const options = api.render.mock.calls[1][1] as {
    callback: (token: string) => void;
    "before-interactive-callback": () => void;
    "after-interactive-callback": () => void;
  };

  act(() => { options["before-interactive-callback"](); });
  mockMode = "light";
  rerender(widget(0));
  expect(api.render).toHaveBeenCalledTimes(2);
  mockMode = "dark";
  rerender(widget(0));
  act(() => { options["after-interactive-callback"](); });
  expect(container.firstElementChild).toHaveAttribute("data-status", "idle");
  expect(accept).not.toHaveBeenCalled();
  act(() => { options.callback("first-token"); });
  expect(container.firstElementChild).toHaveAttribute("data-status", "success");

  mockMode = "light";
  rerender(widget(0));
  expect(api.render).toHaveBeenCalledTimes(2);
  expect(expire).not.toHaveBeenCalled();

  rerender(widget(1));
  expect(api.remove).toHaveBeenCalledWith("widget");
  expect(api.render.mock.calls[2][1]).toMatchObject({ theme: "light", action: "auth_form" });
  act(() => { options.callback("stale-token"); });
  expect(accept).toHaveBeenCalledTimes(1);

  const replacement = api.render.mock.calls[2][1] as Pick<typeof options, "callback">;
  act(() => {
    replacement.callback("first-token");
    replacement.callback("first-token");
  });
  expect(accept).toHaveBeenCalledTimes(2);

  rerender(widget(2));
  expect(api.reset).toHaveBeenCalledWith("widget");
  expect(api.render).toHaveBeenCalledTimes(3);
  act(() => {
    replacement.callback("first-token");
    replacement.callback("first-token");
  });
  expect(accept).toHaveBeenCalledTimes(3);
});
