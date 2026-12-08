import type { WidgetStatus } from "./types";

/** Owns the synchronous state and callback lifetime of one SDK render. */
export function createChallenge() {
  let active = true;
  let phase: WidgetStatus = "idle";

  return {
    get active() { return active; },
    get phase() { return phase; },
    canRefresh(cosmetic: boolean, submitting: boolean) {
      return active && !submitting && (!cosmetic || phase === "idle");
    },
    transition(next: WidgetStatus) {
      phase = next;
    },
    destroy() {
      active = false;
    },
  };
}
