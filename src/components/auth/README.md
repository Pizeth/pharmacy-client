# Authentication components

The Next.js `/login` route renders `Auth` through Refine's `AuthPage`.

- `auth.tsx`: theme defaults and page composition; public compound slots remain compatible.
- `components/AuthFormPanel.tsx`: avatar, theme toggle, mode transition and feedback.
- `components/AuthBackground.tsx`: decorative effects and astronaut.
- `components/RegisterFields.tsx`: registration and confirmation fields under FormProvider.
- `hooks/useAuthSession.ts`: session check, safe destination, One Tap and mode state.
- `hooks/useAuthForm.ts`: shared validation, CAPTCHA state and Refine mutations.
- `ui/authForm.tsx`: accessible form composition and existing public form slots.
- `styles/`: named MUI slots; retain existing `RazethAuth` and `RazethAuthForm` theme keys.
- `LoginFeedback` / `AuthErrorNotice`: shared toast and persistent inline sign-in errors at all viewport widths.
- `unused/`: archived login variants, experiments, and effects from before the active Refine flow. Keep these outside the active login.

Keep application theme files. Moving historical components is not permission to remove theme registrations.
Preserve auth-provider contracts, redirect validation, One Tap guards, CAPTCHA and async registration validation when changing presentation.

## Human verification

The auth form owns the available CAPTCHA token and reserves it for one
authentication mutation at a time. See the [Turnstile lifecycle](../securities/turnstile/README.md)
for the widget refresh, theme, and recovery behavior.
