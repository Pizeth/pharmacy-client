# DataTable 2.4 migration closure audit

November 26, 2026. Client baseline `56fdbd6`. The audit traced Next.js route and layout imports, inspected table and form behavior from source, and compared the current DataTable boundaries with the archived layering branch. Route reachability reflects source wiring.

## Resource inventory

| Surface | Current implementation | Migration implication |
| --- | --- | --- |
| Admin translations, users, roles, and social providers | Feature-owned controllers call `ResourceDataTable`. TranslationKey is the certified windowing pilot. | Keep the existing controllers and opt-in policy. Admin users and roles are candidates for a second complex-resource acceptance pass. |
| HRD public documents | `PublicDocumentsTable` uses `ResourceDataTable` and its feature-owned controller. | Preserve the public route's query, attachments and presentation contracts. |
| Admin Document Tracking | `/admin/documents` renders `TrackingPage`, which already uses `ResourceDataTable`. | Leave deferred under the registration-workflow rule. |
| Protected `/fts` and the shared shell drawer | Both reach `components/fts/search.tsx`, which renders `components/fts/mrtTable.tsx`, the sole MRT import under `src`. It renders 200 generated rows. Its delete handler logs IDs, and edits open a legacy dialog. | Decide what the prototype should display before changing navigation. There is no backed CRUD contract to port from this table. The route is a profile-verification fallback, so retirement requires an explicit replacement destination. |
| `/admin-old` | The route dynamically loads `components/Admin/AdminApp.tsx`, which registers the React Admin `user` resource. Legacy user list, detail, create and edit components, providers and input helpers remain reachable. | Compare the actual legacy behaviors with `/admin/users` before retiring the route or redirecting it. |
| `/search` | Renders `AdvancedSearchPage` but still imports a legacy React Admin login component used only in a commented return. | Remove the unused import in a cleanup change after checking the route and build. |

## Dependencies and architecture

- `material-react-table` remains a direct dependency until both FTS entry points release the old renderer. Review legacy FTS components individually. Some unused-in-JSX imports still connect React Admin dialogs, inputs and helpers to the source graph.
- Removing the MRT renderer cannot retire React Admin. The root theme imports React Admin theme defaults, `/admin-old` depends on its providers and language packs, and the current login source reaches helpers with `ra-core` imports. Check actual hook use, type imports and runtime bundles before removing `react-admin`, `ra-core`, `ra-data-json-server`, `ra-i18n-polyglot`, or the React Admin language packs.
- The DataTable root barrel re-exports core, React, MUI and adapter APIs. Core imports showed no direct MUI, Refine, Next.js or resource-specific dependencies in the audited source. Users and roles use the root barrel alongside individual MUI column factories. That gives an export inventory to narrow later once callers and compatibility paths are known.
- Generic server, live and persistence contracts still have exports under the MUI subtree. Archived PR #31 proposes moving some pure contracts to core and lifecycle hooks to React. Those are useful boundary examples if a second consumer needs them. The branch is 84 commits ahead and 69 behind this baseline, with changes across 80 DataTable files. Adopt individual moves only when a specific caller benefits and compatibility can be tested.
- The audit found no confirmed renderer gap for MRT retirement. Shared selection, actions, filtering, sorting, pagination, cards, sticky header and persistence already exist. The unresolved questions concern FTS data ownership, navigation and legacy workflow parity. Document registration and mutation policy belong to the owning feature.

## Proposed sequence and gates

1. **Start with an FTS route contract audit.** Record the approved role of `/fts`, the drawer entry, search links and the profile-verification fallback. Compare the existing FTS prototype with the separate `/search` surface. A focused implementation PR can then retire the prototype or migrate its presentation to `ResourceDataTable` using the approved data contract. Verify desktop table and mobile cards, keyboard controls, empty and error states, search and existing landing routes. Exercise mutations only where the feature has an authorized API contract.
2. **Certify a second complex resource on the current stack.** Prefer admin users because the modern page already exists and its legacy counterpart exposes a clear parity comparison. Validate auth and profile gates, list and details, selection-gated actions, forms and errors, URL state, table/card continuity, and adapter behavior against the actual endpoint. Keep TranslationKey's windowing certification and pilot scope intact.
3. **Retire the legacy admin route after parity is approved.** Verify deep links, login, authorization and create/edit/detail behavior through the modern route. Audit `/api/admin` separately before removing it. Then remove proven dead imports and files and replace the active shared theme/auth dependencies in bounded changes. Verify theme modes, sign-in, localization and repository-wide typecheck, tests and production build before removing packages from the manifest and lockfile.
4. **Close the public API audit after migrations.** Keep Standard API and Refine interoperability, TanStack v9 feature-bound hooks, the shared table/card controller and MUI slots. Remove exports only after checking route, fixture and test consumers. Revisit the archived layering proposals only for boundaries demonstrated by the migrated resources.

## November 27 implementation

- PR #73 merged after the production heartbeat, explicit reconnect and session revocation checks passed.
- The protected FTS prototype was retired. Old bookmarks redirect to the protected dashboard, and the default menu omits the retired route. Search suggestions still select their result without leaving the current page. The last MRT renderer and its dependency were removed.
- The independent advanced search page no longer imports the unused legacy login component.
- Admin users is the second complex resource candidate. Its existing page and adapter tests are part of regression coverage. Signed-in parity with the legacy route and disposable acceptance remain gates for React Admin retirement.

The source comparison found that the modern Users page already supports
list, detail, create, edit and delete with permission checks. The legacy list
also shows MFA, login attempts, last login, lock state, and actor IDs. The
legacy forms offer an avatar upload and a choice of authentication method.
The modern user schemas expose neither those audit fields nor those write
operations. Confirm which legacy capabilities are still required and compare
the corresponding API contracts before redirecting legacy routes.

React Admin retirement, including `/admin-old`, is deferred. Document Tracking,
row-local subscriptions, and wider windowing rollout remain deferred.

## Users and Better Auth capability review

| Capability | Current implementation | Migration decision |
| --- | --- | --- |
| Avatar | Better Auth stores the image URL in `User.image`. Modern Users and the signed-in profile already read it. NestJS has DiceBear generation and R2 storage. | Support an optional signup file through a validated, account-scoped upload that persists the resulting URL to `User.image`. Keep provider images on social signup when supplied, and use DiceBear when there is no uploaded or provider image. |
| MFA | Better Auth's two-factor plugin and Prisma `twoFactorEnabled` are active. The modern Users response schema does not expose the flag. | If administrators need to see enrollment status, expose the existing boolean through the authorized Users response. |
| Sign-in method | Better Auth persists `lastLoginMethod`, and linked `Account` records identify providers. | Use the recorded method or linked providers for display. Retire the legacy editable authentication-method selector. |
| Sign-in and activity time | Better Auth sessions have creation and update timestamps. The latter changes when the session record updates. | Label a session timestamp according to what it measures. Successful sign-in history across session expiry needs a durable timestamp or audit event. |
| Lock status and audit actors | Prisma and Better Auth define `isLocked`, `createdBy`, and `lastUpdatedBy`. Better Auth marks all three as server-controlled inputs. | Preserve the current lock checks. Verify which write paths populate actor IDs before adding read-only audit display. |
| Failed attempts | The active Better Auth configuration applies rate limiting and Turnstile. The old per-user attempt counter belongs to the legacy auth flow. | Keep the active controls and omit the legacy counter. Rate limiting and a durable per-user attempt count serve different purposes. |

Email/password registration currently calls Better Auth's JSON signup endpoint
with Turnstile. The NestJS multipart Users creation route is admin-only and
creates a Prisma user directly. The generic file upload route is a stub.
Signup avatar upload needs a supported API flow that preserves Better Auth
registration and email verification, validates image bytes and size, binds
the image to the registering account, and cleans up failed or abandoned uploads.

The implementation sends the signup verification link back to Account
Settings. A verified account without an existing image can add a JPEG, PNG,
or WebP up to 2 MB, or skip to officer profile verification. The paired API
change uses the current session and account state and stores the R2 URL in
`User.image`. The signed-in UI uses a generated DiceBear image when that
field is empty. This flow depends on deploying the API endpoint before the
client and has yet to be verified on a deployed environment.

The old `/api/admin/[[...slug]]` proxy forwarded server credentials without
checking the caller in the route handler. The only application reference to
the proxy was in commented code. The active legacy Users provider calls the
configured application API directly. The proxy can therefore be removed
independently of `/admin-old`.

Unreferenced React Admin login and FTS prototype sources are preserved as
commented TypeScript files under `archive/legacy-react-admin`. Each archived
file records its original path. Components still used by `/admin-old` or shared
application routes remain active.

## November 29 legacy Users contract investigation

The isolated browser run signed in with a disposable Better Auth admin and
linked profile. The modern Users list loaded, selecting the test row enabled
its overflow menu, and its detail page displayed the Print action. Opening
`/admin-old` in the same browser sent the user to `/admin-old#/login`.
The disposable user, profile, account and sessions were removed and checked
after the run.

| Workflow | Legacy client contract | Current replacement |
| --- | --- | --- |
| Sign-in | React Admin checks browser storage for `oidc_user` and `oidc_tokens`. Its provider posts to `/auth/login`, `/auth/validate` and `/auth/refresh`, expecting the old user and token response. | The shared login calls Better Auth email or username sign-in with a Turnstile token. The old Nest auth controller is commented out. |
| List and detail | The registered resource is singular `user`. The provider builds URLs from the configured application API and consumes the legacy pagination and record formats. | The modern list uses the versioned plural Users query. Detail uses the authorized admin detail endpoint and maps current user, profile and account fields. |
| Create | The provider posts to `<API_URL>/user` with legacy fields such as `authMethod`, `createdBy` and optional avatar multipart data. | The modern form calls Better Auth admin create. The Nest plural Users create route has a separate contract and does not provide the legacy singular endpoint. Account Settings handles self-service avatar changes. |
| Edit and delete | The provider sends `PUT <API_URL>/user` and `DELETE <API_URL>/user/:id`. The edit form can submit a legacy role, avatar and `lastUpdatedBy`. | The modern forms call Better Auth admin update and remove. The current Nest Users controller has no matching PUT or DELETE handlers. The modern edit form updates identity fields. Role assignment and admin-managed avatar changes are outside that form's current scope. |

The browser evidence covers sign-in and read behavior. The legacy write
findings are source-level contract checks. Finish modern create, edit and
delete acceptance with a second synthetic record and verify cleanup. Treat
legacy role editing, actor inputs and admin avatar uploads as separate
capability decisions before retiring the route. If deep links are carried
forward, account for React Admin hash paths in the client because the
fragment is unavailable to server-side redirects. Keep the shared React
Admin theme dependency in place until its live consumers have been migrated.

The next isolated run reproduced a name-only edit failing because Better
Auth received the unchanged username. After limiting the update payload to
changed fields, the dedicated edit page saved the name and the Users list
displayed it. The row delete dialog removed a separately seeded record.
Create remains pending: the form rejected the disposable address and also
reported an MX validation failure for the supplied Gmail address, even
though the host resolved Gmail MX records. No create request was submitted.
The test users and linked records were removed and checked after the run.

A DNS-only reproduction showed Node's default resolver returning
`ECONNREFUSED`, which the email library reported as missing MX records.
Using the host's configured Wi-Fi resolvers for the disposable API process
allowed the form to validate the address and submit. Better Auth then
rejected creation for missing Sentinel device identification. The isolated
launch cleared its Sentinel server credentials. A matching isolated SDK and
server configuration is needed to verify successful creation with the guard
enabled. Cleanup confirmed no test account or session remained.

Better Auth onboarding for **Razeth Realtime Test** uses
`https://realtime-test.razeth.com` with the default `/api/auth` base path.
The first verification attempt stopped at the Cloudflare Access sign-in
redirect. The service credential below let the dashboard complete
verification with the disposable API running.

Cloudflare Access policy **Better Auth Realtime Test Connection** uses
Service Auth and selects the service token of the same name. Its sole
attachment is **Pharmacy realtime acceptance** at
`realtime-test.razeth.com`. The owner sign-in policy is still attached.
Better Auth verified the connection using the two Cloudflare Access
headers and opened the [Razeth Realtime Test project](https://dash.better-auth.com/razeth-realtime-test).
A request without the service headers still returned HTTP 302.
The replacement token was issued November 29, 2026 with a one-year
duration. The first token, **Better Auth Realtime Test**, has no policy
attachment. Its one-time secret appeared in inspection output during setup.
Remove that unused token with owner approval.

Infisical **Razeth / Development / /** stores the dashboard key as
`REALTIME_TEST_SENTINEL_API_KEY`. Map this to `BETTER_AUTH_API_KEY` only
when launching the disposable API after its database identity check.
Keep the Cloudflare service-token values in Better Auth's saved connection
headers. The test project dashboard presents Sentinel as a Pro feature.
The test identify URL remains unconfigured. Successful Create User
acceptance still requires an enabled Sentinel project and the matching
identify URL in both the API and client Development environments.

### Production Create User acceptance

On November 29, the owner approved one synthetic user in production using
an authorized admin session. The dedicated Create User page validated the
test email and username, submitted successfully with production Sentinel,
and returned to the Users list. The synthetic record appeared in search.
After the owner confirmed permanent deletion of that exact record, the
Users list reported no matching users and zero results for its username.
This verifies production create and cleanup through the application.
The disposable Sentinel configuration remains pending.

### November 30 acceptance status after PR #77

| Area | Verified evidence | Remaining acceptance |
| --- | --- | --- |
| Legacy route and API | PR #77 removed the unused Supabase proxy. The legacy auth and singular Users contracts were checked against current API source. Modern sign-in with a linked profile passed in the disposable browser. On the disposable API, the Users query, admin detail and Better Auth admin get-user requests each returned HTTP 401 without a session. | Verify direct API denials for signed-in non-admin requests. Decide how to handle supported legacy hash bookmarks before redirecting `/admin-old`. |
| Modern Users CRUD | Disposable list, detail, name-only edit and delete passed. Production Create User and deletion of its synthetic fixture passed with owner approval. The capitalization fix has automated regression coverage. | Exercise browser duplicate validation, rejected mutations, double submission, and dedicated-route and dialog parity. Keep disposable Create User open until test Sentinel is configured. |
| Table interactions | Browser selection gating passed. Users tests cover server paging, combined filters and sorting, and the detail print action. | Verify keyboard shortcuts, table/card continuity, 420/900/1280px viewports, and light/dark and LTR/RTL presentation in the browser. |
| Print | The shared renderer test covers mounting all loaded rows on `beforeprint` and restoring windowing on `afterprint`. The Users detail action was visible in the disposable browser. | Verify print preview excludes controls, shows only the intended loaded page and formats the record detail as A4. |
| Cleanup | Disposable fixtures and sessions were removed and checked. Production search returned zero results for the synthetic username after cleanup. | Repeat fixture cleanup for future signed-in runs. |

Keep admin role assignment and admin-managed avatar replacement as explicit
product decisions before retiring the legacy route. Preserve application
Role/CASL authorization independently of Better Auth account administration.

The November 30 rerun passed 77 client Users and shared renderer tests and
7 API authentication-security and Users query tests. These automated
results complement the browser evidence above.

A linked disposable non-admin signed in and reached the dashboard.
The Users list and the dedicated create, detail, edit and delete pages
each displayed “Administrator access is required.” The record routes used
the test account's own ID. This verifies UI route gates. Direct
authenticated denials on the deployed Nest integration still need
separate evidence. The test account,
profile, credential and sessions were removed and checked after the run.

A process-local Better Auth run used the installed admin plugin and an
in-memory adapter. A synthetic member signed in through the normal
session flow. The admin get, create, update and remove handlers all
returned HTTP 403, and the sole user record stayed unchanged. This
verifies the plugin's authorization contract without a network connection
or a write to the application database.

The built-in browser rendered the loopback DataTable fixture in
development mode and exposed the Print table control. Activating the
control timed out and the browser surface did not expose a print preview.
Printed content, control visibility and A4 layout remain unverified in a
real preview. The renderer test above supplies print-event coverage.

The loopback DataTable fixture showed both table print controls at 420,
900 and 1280 CSS pixels. The document stayed within the viewport at each
width. At 420px, toggling the sticky fixture to cards exposed card sorting
and retained pagination. This is shared-renderer coverage. Signed-in Users
layout and persistent table/card state were checked separately below.

On the isolated signed-in Users page, the document stayed within the
viewport at 420, 900 and 1280 CSS pixels. The tested session showed cards
at 420 and 900 and the table at 1280. An explicit card selection persisted
on desktop after reload, and the synthetic row remained visible. The
selected row's `E` shortcut opened its dedicated edit page. The row
remained visible in both light and dark themes. The Create User form
rejected the existing synthetic username and disabled submission. The
browser viewport and theme were restored, the synthetic admin and linked
records were removed, and the isolated services were stopped.

### Users role assignment and optional avatar

The local changes add a separate Save role action for application super
administrators. The API checks the record version and commits the role change
and audit entry in the same transaction. Create User accepts an optional
image upload or HTTPS image URL. An upload can be retried against the created
account without creating another account.

The signed-in ASUS browser check covered layout only. At 1280 and 390 CSS
pixels, identity fields remained full-width and the avatar preview sat left of
the stacked controls. The 390px run covered both upload and URL modes. No
account was submitted. The broader automated run passed 99 client tests and
34 API tests, and the client TypeScript check passed.

Users and Roles now render role badges through the shared resource badge.
Regression tests cover icon alignment, the background and border for saved
hex colors, and the four Users account statuses.

Infisical's API development environment contains the disposable database,
auth secret, Sentinel API key, and four R2 test settings. Its disposable
Sentinel identify URL remains unset. An end-to-end disposable Create User run
still needs that URL and an enabled test Sentinel configuration. Signed-in
role changes and avatar persistence were subsequently verified through loopback
HTTP using real disposable Better Auth database sessions. The run checked the
audit entry, stale-version rejection, initial upload to the test R2 bucket,
replacement rejection, and fixture cleanup.

With owner approval, the current Create User page completed one synthetic
submission on the Sentinel-enabled ASUS client against the production API.
The Users list showed the new account and its exact HTTPS avatar URL. The
owner approved deletion of that record, and the Users list showed no match
after deletion. This hosted run covered the URL avatar mode. Direct file
upload was verified separately against disposable R2.

### December 2 verification after the dependency updates

- Client `c7b11ce` passed 36 focused Users and shared RTL tests across five
  suites. The 42 table geometry tests also passed, including the print-event
  checks that mount loaded rows and restore windowing. These are automated
  checks. Signed-in RTL and actual print preview are still open.
- API `a38e358` passed 41 focused tests for auth configuration, the Users
  query, role assignments, and account settings. Direct signed-in non-admin
  HTTP checks against the deployed Nest integration remain open.
- Infisical Development passed the disposable database identity guard. The
  disposable auth secret and Sentinel API key were present, and the test
  Sentinel identify URL was unset. No database connection or fixture write
  was needed for this configuration check.
- Vercel confirmed production commit `c7b11ce` on `hr.razeth.com`.
  Northflank reported a successful build for API commit `a38e358`.
  Production `/login` and API `/health/ready` both returned HTTP 200.
  The API readiness response does not identify the serving commit.
- The guarded loopback realtime harness passed on API `a38e358` with two
  real disposable Better Auth cookie sessions. It verified mutation/refetch,
  reconnect, rejected actors and origins, and stream shutdown after permission
  or session revocation. Cleanup verified that owned fixtures were removed and
  existing records and grants were preserved. This is disposable HTTP evidence
  for translations. Production automatic browser reconnect and permission-only
  revocation, and the Users-specific non-admin HTTP checks, remain open.
- The signed-in ASUS dev client verified role assignment layout in both the
  Users edit dialog and dedicated page. The field showed its empty assignment
  label, the role form was visibly separated from identity actions, and the
  dropdown stayed within the viewport at 390 CSS pixels. No account was edited.

### December 3–4 print and authorization verification

- Owner-provided Chrome previews from the ASUS dev client verified that Users
  table printing includes all three loaded rows on one sheet and omits app
  navigation, pagination, and utility columns. The first record-detail page
  displayed A4 paper size and a readable email verification badge. The
  remaining detail pages were outside the screenshot.
- Client `1b8fc3a` (PR #81) passed 68 focused print, geometry, detail, and RTL
  tests. Another 47 tests passed for headers, cells, filters, resizing, and row
  pinning. Vercel confirmed that `hr.razeth.com` serves `1b8fc3a`. Native Safari
  preview is deferred because a Safari test device is unavailable.
- Production Users query and admin detail returned HTTP 401 without a session.
  A separate loopback run on merged API `0c2db02` used the real Nest controller
  and authorization guard with a disposable Better Auth session and service
  stubs that fail if invoked. The non-admin received HTTP 403 for the role list,
  admin detail, and create routes. The same run passed disposable realtime
  reconnect and permission revocation and verified fixture cleanup.
- On December 6, the signed-in loopback TranslationKey harness loaded a
  disposable row using an RTL theme. The browser verified that table columns
  ran from right to left, the row could be selected and expanded, and the card
  view preserved the selection. The harness verified fixture cleanup. The RTL
  configuration was confined to the temporary harness bundle.
- On December 6, production permission-only revocation returned HTTP 403 for a
  new TranslationKey stream and closed an already-open stream within 14.833
  seconds. Cleanup restored the grant and verified the observer was disabled
  and banned with zero sessions. See the [production realtime evidence](datatable-production-realtime-2-0-6.md#december-6-production-permission-only-revocation).
- The signed-in production Translations tab reopened its SSE stream after
  Chrome's network connection was restored without a reload. The Network log
  showed HTTP 200, `text/event-stream`, and a follow-up table query. See the
  [browser reconnect evidence](datatable-production-realtime-2-0-6.md#december-6-production-browser-reconnect).
- On December 6, the signed-in non-admin observer received HTTP 403 from the
  deployed Users query, admin roles, and admin detail endpoints. The navigation
  endpoint returned HTTP 200 for the same session before and after the denials.
  Cleanup verified the observer was disabled and banned with zero sessions.

## Phase 2.4.3 Admin Users closeout

The modern Users resource uses the shared table, feature-owned forms, and
existing identity and application authorization services. Signed-in testing
covered list, detail, identity edit, delete, audited role assignment and
avatar persistence across the disposable and approved hosted runs above.
The production non-admin probe distinguished authorization denial from an
expired session. The disposable observer also opened Roles directly, saw the
access denial, and continued to Translations in the same browser session.
Production super-admin navigation exposed Users, Roles, and Translations at
1280 px and in the 390 px drawer. On December 7, the signed-in disposable
observer opened Translations and confirmed that the 390 px drawer included
Translations while hiding Users and Roles. Cleanup removed the disposable
observer, credential, sessions, profile, and role.

The Create User regression covers repeated submission while the first request
is pending, a server-side duplicate error, draft preservation, and a corrected
retry. Existing coverage also checks duplicate username and email validation,
avatar upload retry without creating a second user, and confirmation before
deletion.

Carry forward only the active identity capabilities documented in the Users
and Better Auth review. Linked providers and recorded sign-in method replace
the editable legacy method field. MFA enrollment remains owned by Better Auth,
and the legacy attempt counter is retired. Actor identity remains server-owned.
Administrator avatar handling covers initial assignment.

The signed-in RTL browser run exercised TranslationKey on the shared stack.
The application offers English and Khmer, so Users has no active RTL locale.
Native Safari printing and disposable Sentinel Create User remain deferred.
Hosted Sentinel Create User with an HTTPS avatar and disposable R2 upload
already passed independently.

## Phase 2.4.4 Legacy Admin route

The current Users routes cover the legacy list, create, edit, and detail
workflows using Better Auth and application authorization. The observed
legacy sign-in redirect and missing legacy write contracts make the modern
routes the supported destinations for those workflows.

`/admin-old` redirects to Users. Recognized legacy create, edit, and detail
bookmarks retain their destination. Unknown fragments and legacy list
parameters fall back to the Users list. The destination applies the existing
session, profile, and authorization checks.

The retired validator and its legacy callers are preserved as commented
TypeScript under `archive/legacy-react-admin/validation`, with their original
paths recorded. Modern Users, registration, and officer-ID verification use
the existing React Hook Form validation hooks and services.

## Phase 2.4.5 React Admin dependency retirement

Client PR #89 removed the remaining active imports, theme overrides, and
dependencies. Retired source remains available as commented TypeScript under
`archive/legacy-react-admin`. At client commit `7ffa1f7`, the installed package
tree contains neither React Admin nor Material React Table.

## Phase 2.4.6 Public API and dependency boundaries

The audit used client commit `7ffa1f7`. The application entry point is
`ResourceDataTable`. Feature modules own column definitions, queries, forms,
permission checks, and mutations. Table and card presentations consume the
same controller. MUI owns the renderer and its theme slots.

Core builds table options and manages features, registries, commands, and events
without importing React, MUI, Refine, or application features. The React layer
owns TanStack React binding and runtime hooks. The MUI renderer has no Refine
imports. TranslationKey composes the Refine request and live adapters from its
feature controller.

The adapter boundary is one-way but still coupled to the MUI directory layout.
Standard API and Refine import the shared server query and result contracts
from `mui`, and the Refine live and Next URL adapters also import shared
normalization or state helpers there. Those paths are used by active callers.
The root barrel exposes all four layers, while feature, theme, and development
code also use narrower entry points. Treat both forms as compatibility
surfaces until their consumers are migrated.

Preserve the current exports and utilities for this closeout. A future
renderer-independent consumer would justify moving one shared contract at a
time with compatibility re-exports. PR #31 is an architectural reference.
Native Safari print preview, disposable hosted Sentinel acceptance, and
multi-replica realtime remain outside the verified migration scope.
Multi-replica realtime remains a gate before scaling. The
[December 8 production trace](datatable-production-realtime-2-0-6.md#december-8-production-five-minute-stream-rollover)
verified a five-minute stream rollover.

## Phase 2.4.7 Migration certification

December 8, 2026. The client migration is complete within the accepted scope.

| Gate | Evidence |
| --- | --- |
| TranslationKey and Users | The signed-in, authorization, and CRUD evidence above covers both resources. The repository suite passed all 1,242 tests after React Admin removal. |
| Standard API and Refine | TranslationKey uses Refine to execute the Standard API wire contract. The existing adapter proof exercises interchangeable loaders through the same renderer. |
| Shared table and card behavior | The same controller owns filters, selection, and row identity across both presentations. The signed-in RTL run above verified selection continuity. |
| Presentation ownership | The shared renderer uses MUI theme slots. Resource-specific configuration stays with its feature. |
| Legacy retirement | FTS bookmarks redirect to the protected dashboard, supported Admin bookmarks redirect to Users, and MRT and React Admin are absent from the installed client dependency tree. |
| Release verification | The audit PR passed GitHub CI and its Vercel preview build. The local Webpack production build completed TypeScript and generated all 41 static pages. The default local Windows Turbopack build reproduced a worker startup error. |

The deferred acceptance checks above retain their scope. Wider windowing
rollout and row-local subscriptions remain deferred. Document Tracking stays
outside this migration pending confirmation of its registration workflow.
