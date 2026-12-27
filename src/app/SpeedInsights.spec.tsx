import { render } from "@testing-library/react";
import {
  SpeedInsights,
  filterSpeedInsightsEvent,
  type SpeedInsightsBeforeSend,
} from "./SpeedInsights";

const mockVercelSpeedInsights = jest.fn(
  (_props: { beforeSend?: SpeedInsightsBeforeSend }) => null,
);

jest.mock("@vercel/speed-insights/next", () => ({
  SpeedInsights: (props: { beforeSend?: SpeedInsightsBeforeSend }) =>
    mockVercelSpeedInsights(props),
}));

beforeEach(() => {
  mockVercelSpeedInsights.mockClear();
});

it.each([
  "/admin/users/12",
  "/admin-old",
  "/auth/callback",
  "/login?callbackUrl=%2Fadmin",
  "/settings",
  "/hrd-private",
])("drops speed insights events from %s", (path) => {
  expect(
    filterSpeedInsightsEvent({
      type: "vital",
      url: `https://hr.example.com${path}`,
    }),
  ).toBeNull();
});

it.each(["not-a-valid-url", "file:///", "ftp://hr.example.com/hrd"])(
  "drops speed insights events with malformed or non-HTTP(S) URL %s",
  (url) => {
    expect(
      filterSpeedInsightsEvent({
        type: "vital",
        url,
      }),
    ).toBeNull();
  },
);

it.each([
  ["https://hr.example.com/?callbackUrl=%2Fadmin#top", "https://hr.example.com/", "/"],
  ["https://hr.example.com/hrd?tab=all#list", "https://hr.example.com/hrd", "/hrd"],
  [
    "https://hr.example.com/hrd/documents?query=example#results",
    "https://hr.example.com/hrd/documents",
    "/hrd/documents",
  ],
])(
  "keeps public speed insights events for %s and strips query strings and fragments",
  (inputUrl, expectedUrl, route) => {
    expect(
      filterSpeedInsightsEvent({
        type: "vital",
        url: inputUrl,
        route,
      }),
    ).toEqual({
      type: "vital",
      url: expectedUrl,
      route,
    });
  },
);

it("overwrites query-derived route values and strips embedded credentials", () => {
  expect(
    filterSpeedInsightsEvent({
      type: "vital",
      url: "https://alice:secret@hr.example.com/hrd?email%3Dalice%40example.com=hrd#top",
      route: "/[email=alice@example.com]",
    }),
  ).toEqual({
    type: "vital",
    url: "https://hr.example.com/hrd",
    route: "/hrd",
  });
});

it("passes filterSpeedInsightsEvent as beforeSend to Vercel SpeedInsights", () => {
  render(<SpeedInsights />);
  expect(mockVercelSpeedInsights).toHaveBeenCalledWith({
    beforeSend: filterSpeedInsightsEvent,
  });
});
