# Turnstile lifecycle

The sign-in and registration forms use the shared Turnstile widget. The
authentication form owns the available token and synchronously reserves it for a
single Refine mutation. Settlement releases only the matching reservation.
Cloudflare expiry clears token availability and defers widget replacement while
the mutation is pending.

- `Turnstile.tsx` renders the widget, recovery feedback, and the Next.js script.
- `turnstile/useTurnstile.ts` coordinates the SDK widget, refresh, and theme fade.
- `turnstile/challenge.ts` owns each widget's synchronous lifecycle and lifetime.
- `turnstile/useTurnstileScript.ts` handles script readiness and a bounded fallback.
- `turnstile/styles.ts` defines the typed MUI slots.

A theme change fades out an idle widget over 150 ms and replaces it only if it
is still idle when the fade ends. Reduced motion skips the fade. Interactive,
verified, and submitting challenges stay visible while the next theme waits.
Each refresh creates a widget with fresh callbacks, because the documented
Cloudflare reset API provides no challenge-cycle identifier. Removed callbacks
cannot remove or repopulate a newer token. The viewport reserves the flexible
widget's height and trims the border only for a widget rendered in dark mode.
After a widget error, the retry button creates a fresh challenge and callbacks
from the failed widget are ignored.

The auth provider forwards `x-captcha-response` with action `auth_form`.
The companion API source registers Sentinel before the Better Auth CAPTCHA
plugin. The installed Sentinel SDK describes its HTTP 423 proof-of-work
response as an early `onRequest` response before CAPTCHA. This is source evidence.
The deployed middleware order was not checked in this change. The widget
refreshes after the logical mutation settles.

The production strategy uses one widget. Cloudflare documents explicit
execution, but promotion of a hidden standby challenge would add a separate
widget identity, accessibility concerns, and token ownership rules. The
single-widget implementation keeps every interactive challenge visible and
retains one authoritative token.
