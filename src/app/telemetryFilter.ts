export interface TelemetryEventWithUrl {
  url: string;
}

export function isAllowedPublicTelemetryPath(pathname: string): boolean {
  return pathname === "/" || pathname === "/hrd" || pathname.startsWith("/hrd/");
}

export function filterPublicTelemetryEvent<T extends TelemetryEventWithUrl>(
  event: T,
): T | null {
  let url: URL;
  try {
    url = new URL(event.url);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return null;
  }
  if (!isAllowedPublicTelemetryPath(url.pathname)) {
    return null;
  }
  url.search = "";
  url.hash = "";
  return { ...event, url: url.href };
}
