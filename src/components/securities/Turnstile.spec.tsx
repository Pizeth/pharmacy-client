import { act, fireEvent, render, screen } from "@testing-library/react";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import { StrictMode, useEffect, useEffectEvent } from "react";
import { Turnstile } from "./Turnstile";
import type { TurnstileRenderOptions } from "./turnstile/types";

let mockMode: "light" | "dark" = "light";
jest.mock("@mui/material/styles", () => ({
  ...jest.requireActual("@mui/material/styles"),
  useColorScheme: () => ({ mode: mockMode }),
}));

jest.mock("next/script", () => ({
  __esModule: true,
  default: function MockScript({ onReady }: { onReady: () => void }) {
    const notifyReady = useEffectEvent(onReady);
    useEffect(() => { notifyReady(); }, []);
    return null;
  },
}));

const theme = createTheme({ cssVariables: true });

beforeAll(() => {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: (media: string) => ({ media, matches: false }),
  });
});

afterAll(() => {
  Reflect.deleteProperty(window, "matchMedia");
});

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
  window.turnstile = { render: renderWidget, remove: jest.fn() };
  act(() => { jest.advanceTimersByTime(50); });
  expect(renderWidget).toHaveBeenCalledTimes(1);
});

it("reports missing configuration without initializing Cloudflare", () => {
  const renderWidget = jest.fn(() => "widget");
  window.turnstile = { render: renderWidget, remove: jest.fn() };
  render(<ThemeProvider theme={theme}><Turnstile siteKey="" onSuccess={jest.fn()} /></ThemeProvider>);
  expect(screen.getByRole("status")).toHaveTextContent("Human verification is unavailable");
  expect(renderWidget).not.toHaveBeenCalled();
});

it("recovers from a script initialization timeout when the API is available on retry", () => {
  jest.useFakeTimers();
  render(<ThemeProvider theme={theme}><Turnstile siteKey="test-site-key" onSuccess={jest.fn()} /></ThemeProvider>);
  act(() => { jest.advanceTimersByTime(5000); });
  expect(screen.getByRole("status")).toHaveTextContent("took too long");
  const renderWidget = jest.fn(() => "widget");
  window.turnstile = { render: renderWidget, remove: jest.fn() };
  fireEvent.click(screen.getByRole("button", { name: "Retry verification" }));
  expect(renderWidget).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole("status")).toBeNull();
});

it("ignores callbacks from a failed widget and accepts verification after retry", () => {
  const api = {
    render: jest.fn((_element: HTMLElement, _options: TurnstileRenderOptions) => "widget"),
    remove: jest.fn(),
  };
  window.turnstile = api;
  const onSuccess = jest.fn();
  render(<ThemeProvider theme={theme}><Turnstile siteKey="test-site-key" onSuccess={onSuccess} /></ThemeProvider>);

  const failed = api.render.mock.calls[0][1];
  act(() => {
    failed["error-callback"]();
    failed["before-interactive-callback"]();
    failed.callback("stale-token");
    failed["expired-callback"]();
  });
  expect(onSuccess).not.toHaveBeenCalled();
  expect(api.render).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("status")).toHaveTextContent("encountered an error");

  fireEvent.click(screen.getByRole("button", { name: "Retry verification" }));
  expect(api.remove).toHaveBeenCalledTimes(1);
  expect(api.render).toHaveBeenCalledTimes(2);
  act(() => { api.render.mock.calls[1][1].callback("fresh-token"); });
  expect(onSuccess).toHaveBeenCalledWith("fresh-token");
});

it("replaces an expired widget and clears its token exactly once", () => {
  const api = {
    render: jest.fn((_element: HTMLElement, _options: TurnstileRenderOptions) => "widget"),
    remove: jest.fn(),
  };
  window.turnstile = api;
  const onSuccess = jest.fn();
  const onExpire = jest.fn();
  render(<ThemeProvider theme={theme}><Turnstile siteKey="test-site-key" onSuccess={onSuccess} onExpire={onExpire} /></ThemeProvider>);
  const options = api.render.mock.calls[0][1];
  act(() => { options.callback("verified-token"); });
  act(() => {
    options["expired-callback"]();
    options["expired-callback"]();
    options.callback("stale-token");
  });
  expect(onExpire).toHaveBeenCalledTimes(1);
  expect(onSuccess).toHaveBeenCalledTimes(1);
  expect(api.render).toHaveBeenCalledTimes(2);
});

it("replaces a timed-out interactive challenge and ignores its late callbacks", () => {
  const api = {
    render: jest.fn((_element: HTMLElement, _options: TurnstileRenderOptions) => "widget"),
    remove: jest.fn(),
  };
  window.turnstile = api;
  const onSuccess = jest.fn();
  const onExpire = jest.fn();
  const { container } = render(<ThemeProvider theme={theme}><Turnstile siteKey="test-site-key" onSuccess={onSuccess} onExpire={onExpire} /></ThemeProvider>);
  const options = api.render.mock.calls[0][1];
  act(() => {
    options["before-interactive-callback"]();
    options["timeout-callback"]();
    options.callback("stale-token");
  });
  expect(api.render).toHaveBeenCalledTimes(2);
  expect(container.firstElementChild).toHaveAttribute("data-status", "idle");
  expect(onExpire).not.toHaveBeenCalled();
  expect(onSuccess).not.toHaveBeenCalled();
});

it("rejects callbacks from a partially rendered widget that threw", async () => {
  const renderWidget = jest.fn((_element: HTMLElement, _options: TurnstileRenderOptions) => "widget");
  renderWidget.mockImplementationOnce((element, options) => {
    element.append(document.createElement("iframe"));
    queueMicrotask(() => {
      options.callback("stale-token");
    });
    throw new Error("Widget render failed");
  });
  window.turnstile = { render: renderWidget, remove: jest.fn() };
  const onSuccess = jest.fn();
  const { container } = render(<ThemeProvider theme={theme}><Turnstile siteKey="test-site-key" onSuccess={onSuccess} /></ThemeProvider>);
  expect(await screen.findByRole("status")).toHaveTextContent("encountered an error");
  expect(container.querySelector("iframe")).toBeNull();
  expect(onSuccess).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Retry verification" }));
  expect(renderWidget).toHaveBeenCalledTimes(2);
});

it("defers expiry during submission and refreshes with the latest theme on settlement", () => {
  const api = {
    render: jest.fn((_element: HTMLElement, _options: TurnstileRenderOptions) => "widget"),
    remove: jest.fn(),
  };
  window.turnstile = api;
  const accept = jest.fn();
  const expire = jest.fn();
  let submitting = false;
  const widget = (resetVersion: number) => (
    <ThemeProvider theme={theme}>
      <Turnstile siteKey="test-site-key" onSuccess={accept} onExpire={expire}
        isSubmitting={() => submitting} resetVersion={resetVersion} />
    </ThemeProvider>
  );
  const { rerender, container } = render(widget(0));
  const options = api.render.mock.calls[0][1];
  act(() => { options.callback("first-token"); });
  submitting = true;
  mockMode = "dark";
  rerender(widget(0));
  act(() => {
    options["expired-callback"]();
    options.callback("late-token");
  });
  expect(container.firstElementChild).toHaveAttribute("data-status", "expired");
  expect(expire).toHaveBeenCalledTimes(1);
  expect(api.render).toHaveBeenCalledTimes(1);
  expect(accept).toHaveBeenCalledTimes(1);

  submitting = false;
  rerender(widget(1));
  expect(api.render.mock.calls[1][1]).toMatchObject({ theme: "dark" });
  expect(expire).toHaveBeenCalledTimes(1);
});

it("cancels theme replacement when verification succeeds during the fade", () => {
  jest.useFakeTimers();
  const api = {
    render: jest.fn((_element: HTMLElement, _options: TurnstileRenderOptions) => "widget"),
    remove: jest.fn(),
  };
  window.turnstile = api;
  const onSuccess = jest.fn();
  const widget = () => (
    <ThemeProvider theme={theme}>
      <Turnstile siteKey="test-site-key" onSuccess={onSuccess} />
    </ThemeProvider>
  );
  const { rerender, container } = render(widget());
  mockMode = "dark";
  rerender(widget());
  act(() => {
    jest.advanceTimersByTime(75);
    api.render.mock.calls[0][1].callback("verified-token");
    jest.advanceTimersByTime(75);
  });
  expect(api.remove).not.toHaveBeenCalled();
  expect(container.firstElementChild).toHaveAttribute("data-status", "success");
});

it("cancels a pending theme replacement when the requested theme switches back", () => {
  jest.useFakeTimers();
  const api = { render: jest.fn(() => "widget"), remove: jest.fn() };
  window.turnstile = api;
  const onSuccess = jest.fn();
  const widget = () => <ThemeProvider theme={theme}><Turnstile siteKey="test-site-key" onSuccess={onSuccess} /></ThemeProvider>;
  const { rerender } = render(widget());
  mockMode = "dark";
  rerender(widget());
  act(() => { jest.advanceTimersByTime(75); });
  mockMode = "light";
  rerender(widget());
  act(() => { jest.advanceTimersByTime(150); });
  expect(api.render).toHaveBeenCalledTimes(1);
  expect(api.remove).not.toHaveBeenCalled();
  mockMode = "dark";
  rerender(widget());
  act(() => { jest.advanceTimersByTime(149); });
  expect(api.render).toHaveBeenCalledTimes(1);
  act(() => { jest.advanceTimersByTime(1); });
  expect(api.render).toHaveBeenCalledTimes(2);
});

it("keeps two widgets independent and ignores callbacks after Strict Mode cleanup", () => {
  const api = {
    render: jest.fn((element: HTMLElement, _options: TurnstileRenderOptions) => element.outerHTML),
    remove: jest.fn(),
  };
  window.turnstile = api;
  const first = jest.fn();
  const second = jest.fn();
  const { unmount } = render(
    <StrictMode>
      <ThemeProvider theme={theme}>
        <Turnstile siteKey="first-site" onSuccess={first} />
        <Turnstile siteKey="second-site" onSuccess={second} />
      </ThemeProvider>
    </StrictMode>,
  );
  const firstOptions = api.render.mock.calls.findLast(([, options]) => options.sitekey === "first-site")?.[1];
  const secondOptions = api.render.mock.calls.findLast(([, options]) => options.sitekey === "second-site")?.[1];
  expect(firstOptions).toBeDefined();
  expect(secondOptions).toBeDefined();
  act(() => { firstOptions?.callback("shared-test-token"); });
  expect(first).toHaveBeenCalledTimes(1);
  expect(second).not.toHaveBeenCalled();
  act(() => { secondOptions?.callback("shared-test-token"); });
  expect(second).toHaveBeenCalledTimes(1);
  unmount();
  act(() => { firstOptions?.callback("after-unmount"); });
  expect(first).toHaveBeenCalledTimes(1);
});

it("verifies only on a token, preserves the widget on theme change, and ignores removed callbacks", () => {
  jest.useFakeTimers();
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
  act(() => { jest.advanceTimersByTime(150); });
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
  expect(api.reset).not.toHaveBeenCalled();
  expect(api.render).toHaveBeenCalledTimes(4);
  act(() => { replacement.callback("expired-widget-token"); });
  expect(accept).toHaveBeenCalledTimes(2);
  const fresh = api.render.mock.calls[3][1] as Pick<typeof options, "callback">;
  act(() => {
    fresh.callback("first-token");
    fresh.callback("first-token");
  });
  expect(accept).toHaveBeenCalledTimes(3);
});
