import { filterAnalyticsEvent } from "./WebAnalytics";

jest.mock("@vercel/analytics/next", () => ({ Analytics: () => null }));

it.each(["/admin/users/12", "/admin-old", "/auth/callback", "/settings"])(
  "drops events from %s",
  (path) => {
    expect(filterAnalyticsEvent({ type: "pageview", url: `https://hr.example.com${path}` })).toBeNull();
  },
);

it("keeps public HRD page views and removes query strings and fragments", () => {
  expect(filterAnalyticsEvent({
    type: "pageview",
    url: "https://hr.example.com/hrd/documents?query=example#results",
  })).toEqual({ type: "pageview", url: "https://hr.example.com/hrd/documents" });
});
