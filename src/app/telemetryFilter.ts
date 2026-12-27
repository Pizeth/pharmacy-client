export interface TelemetryEventWithUrl {
  url: string;
}

export interface SanitizedTelemetryUrl {
  href: string;
  pathname: string;
}

export function isAllowedPublicTelemetryPath(pathname: string): boolean {
  return pathname === "/" || pathname === "/hrd" || pathname.startsWith("/hrd/");
}

export function sanitizePublicTelemetryUrl(
  rawUrl: string,
): SanitizedTelemetryUrl | null {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return null;
  }
  if (!isAllowedPublicTelemetryPath(url.pathname)) {
    return null;
  }
  url.username = "";
  url.password = "";
  url.search = "";
  url.hash = "";
  return { href: url.href, pathname: url.pathname };
}

export function filterPublicTelemetryEvent<T extends TelemetryEventWithUrl>(
  event: T,
): T | null {
  const sanitized = sanitizePublicTelemetryUrl(event.url);
  if (!sanitized) {
    return null;
  }
  return { ...event, url: sanitized.href };
}
