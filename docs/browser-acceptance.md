# Browser testing and web configuration

Use `https://realtime-test.razeth.com` as the dedicated hosted target for
isolated realtime acceptance. Cloudflare Access protects the ASUS Tunnel route,
which points to the isolated loopback gateway at `127.0.0.1:8084`. Start the
isolated origin for each acceptance run and verify its health before signing in.
Follow the [hosted acceptance runbook](datatable-production-realtime-2-0-6.md#hosted-disposable-acceptance).
Before mutating records, confirm that its API uses Infisical's
`REALTIME_TEST_DATABASE_URL` and that the disposable database is distinct from
the application database. Use synthetic accounts and fixtures and verify cleanup
after the run. For local acceptance, use the isolated loopback client and API.
Treat `asus-hr.razeth.com` and `hr.razeth.com` as production-backed unless their
runtime configuration proves otherwise.

For explicitly authorized production TranslationKey realtime acceptance, reuse
`codex_realtime_prod_20261123@example.com` and its dedicated read-only role
`codex_realtime_prod_20261123`. Keep the linked synthetic profile and limit the
role to reading TranslationKey and TranslationCategory. Start from a disabled
account with no sessions. For an approved run, issue a fresh credential through
the authorized admin workflow, enable the account for the test, then disable it
and revoke its sessions. Verify that temporary records are gone and the account
has no active sessions. Keep credentials out of Git and chat. Routine seed
runs must leave this account disabled. Use the disposable environment for
other acceptance work.

Use the Codex built-in in-app browser for visual testing, signed-in checks,
and authorized web configuration. Keep browser work in the background unless
the user asks to watch it. Reuse existing in-app tabs and sessions.
Do not open or control the user's Google Chrome, Edge, or other external
browser, or request whole-screen access, unless the user explicitly asks.
When sign-in is needed, open the relevant page in the built-in browser and
ask the user to sign in there. Resume verification after sign-in.
If the built-in browser tools are unavailable, continue terminal and automated
checks and report the specific visual verification that remains pending.
Do not substitute an external browser automatically.
