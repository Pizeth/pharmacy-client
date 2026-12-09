import { useEffect, useEffectEvent, useRef, useState } from "react";

const API_READY_CHECK_MS = 50;
const API_READY_TIMEOUT_MS = 5000;

/** Bridges Next.js script load to API readiness, with a bounded delayed-init fallback. */
export function useTurnstileScript(onReady: () => void, onTimeout: () => void) {
  const [waiting, setWaiting] = useState(false);
  const notified = useRef(false);
  const notify = () => {
    if (notified.current) return;
    notified.current = true;
    onReady();
  };
  const ready = useEffectEvent(notify);
  const timeout = useEffectEvent(onTimeout);

  useEffect(() => {
    if (!waiting) return undefined;
    const deadline = performance.now() + API_READY_TIMEOUT_MS;
    const timer = window.setInterval(() => {
      if (typeof window.turnstile?.render === "function") {
        setWaiting(false);
        ready();
      } else if (performance.now() >= deadline) {
        setWaiting(false);
        timeout();
      }
    }, API_READY_CHECK_MS);
    return () => { window.clearInterval(timer); };
  }, [waiting]);

  return () => {
    if (typeof window.turnstile?.render === "function") {
      setWaiting(false);
      notify();
    } else if (!notified.current) {
      setWaiting(true);
    }
  };
}
