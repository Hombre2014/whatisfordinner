# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.0.6] - 2026-11-30

### Added in 0.0.6

- Authentication with Clerk (`@clerk/nextjs` 7, `@clerk/localizations`): email and password, with an emailed code or link. Social login is not enabled for now.
- Sign-in and sign-up pages at `/en/sign-in`, `/bg/sign-in`, `/en/sign-up` and `/bg/sign-up` (Clerk's ready-made forms, in `components/auth/`). Clerk's own text is Bulgarian on `/bg/...` (`i18n/clerk.ts`).
- Header controls (`AuthControls`): Sign in and Sign up links for visitors, Clerk's user menu once signed in. New `Auth` messages in both languages (draft Bulgarian wording: "Вход", "Регистрация").
- Route gating in `proxy.ts`: Recipes, My Kitchen, Friends and Find dinner need a signed-in user (visitors go to the sign-in page of their language and return to the page afterward). Home, Help, sign-in and sign-up are public. The path rules are in `lib/route-access.ts`.
- `.env.example` with the two Clerk keys (placeholders only).
- Tests for the proxy, the path rules, the header controls, the sign-in and sign-up panels and the Clerk localization map (coverage stays above 80%).

### Changed in 0.0.6

- `proxy.ts` now wraps the `next-intl` middleware in `clerkMiddleware`; its matcher follows Clerk's recommended one, and API routes skip the language redirect but still get Clerk.
- `ClerkProvider` wraps the app inside `<body>` of `app/[locale]/layout.tsx`.
- The language switcher is wrapped in `<Suspense>` in the header, because the sign-in and sign-up catch-all routes only know their path at runtime (Cache Components).
- Clerk's English text is passed explicitly (`enUS`), so the user menu returns to English when the language is switched back from Bulgarian; an `undefined` localization is ignored by Clerk.
- `.gitignore` lists `.env.local` explicitly.
- Clerk dashboard (Development instance): email verification at sign-up is off, because the verification link and code emails failed during testing. It must be turned back on (code, not link) before real users are invited; recorded in section 7.1 of the technical documentation.
- `docs/Technical_documentation.md` (stack, environment variables, section 7.1, UI), the development plan, `AGENTS.md` and the Copilot instructions list Clerk as installed.

## [0.0.5] - 2026-11-27

### Added in 0.0.5

- Internationalization with `next-intl` 4: English (`en`) and Bulgarian (`bg`), always in the URL (`/en/recipes`, `/bg/recipes`). `proxy.ts` redirects unprefixed paths using the cookie, then the browser's `Accept-Language`, then English. Files: `i18n/routing.ts`, `i18n/navigation.ts`, `i18n/request.ts` (reads the locale with `next/root-params`), `global.d.ts` (typed keys).
- `messages/en.json` and `messages/bg.json` with every UI text (draft Bulgarian wording, to be reviewed), and a test that fails when the two files differ in keys, tags or placeholders.
- Language switcher in the header (shadcn `dropdown-menu`): each language is named in itself and the current page is kept.
- `PlaceholderPage` and `getPageMetadata` (`lib/page-metadata.ts`) for translated placeholder pages and page titles.
- Test helper `renderWithIntl` (`__tests__/render-with-intl.tsx`).
- Bulgarian spell-check dictionary (`@cspell/dict-bg-bg`), configured in `.vscode/settings.json`.

### Changed in 0.0.5

- All routes moved under `app/[locale]/`; the root layout is now `app/[locale]/layout.tsx` and sets `<html lang>` from the locale. `next.config.ts` uses the `next-intl` plugin.
- Every component now reads its texts from the message files and links with the locale-aware `Link` and `usePathname` from `@/i18n/navigation`. Navigation items use translation keys instead of labels.
- Tests render with the real messages and cover both languages (44 tests, coverage above 80%). `vitest.config.mts` bundles `next-intl` with the tests (so its navigation can be mocked) and includes `i18n/` in coverage.
- The Cyrillic ignore of the spell checker is removed in favor of the Bulgarian dictionary.
- Locale codes are `en` and `bg` (not `en-US`) in URLs, code and the `users.locale` column of the data model.
- `AGENTS.md`, the Copilot instructions, the i18n instructions, the frontend agent and the component-creation skill describe the installed setup. The development plan ticks the language items of M2 and marks M2 as split across v0.0.5 to v0.0.7 (i18n, Clerk, database).

### Fixed in 0.0.5

- Mobile menu: the close button is now translated (`Nav.closeMenu`, "Close menu" / "Затвори менюто") instead of the English default of the shadcn sheet (CodeRabbit review on PR #6).
- Footer: a space now separates the app name from the translated tagline (CodeRabbit review on PR #6).
- `messages/messages.test.ts` now compares formatted ICU arguments such as `{count, number}` by name, so a renamed argument is caught (CodeRabbit review on PR #6).
- Component-creation skill and i18n instructions: `useTranslations` for synchronous components, `await getTranslations` for async Server Components (CodeRabbit review on PR #6).

## [0.0.4] - 2026-11-27

### Changed in 0.0.4

- Changelog rules: there is no `Unreleased` section. Every change is logged under the version being worked on, and that version stays until its branch is merged. A merged version is closed; the next work starts the next version.
- After a merge, the version is tagged `vx.y.z` on GitHub (annotated tag, pushed explicitly) so the changelog compare links resolve. The rule is in `AGENTS.md`, the documents agent and the release steps of the git-operator agent.
- Release steps in the git-operator agent now tag the PR's merge commit by SHA instead of `HEAD`, so a later commit on the base branch cannot be tagged by mistake (CodeRabbit review on PR #5).
- Git tags `v0.0.2` and `v0.0.3` created on GitHub (they were missing).

## [0.0.3] - 2026-11-27

### Added in 0.0.3

- shadcn/ui (Radix base, style `radix-nova`) with `components.json`, `lib/utils.ts` (`cn()` from the `cn` package) and the `button`, `card` and `sheet` components.
- Dark mode with `next-themes` (light, dark or system) and a theme toggle in the header.
- App shell: sticky header with main navigation (Home, Recipes, My Kitchen, Friends, Help), a slide-in mobile menu, footer, and a skip-to-content link.
- Home page with the "What can I have for dinner?" hero and three feature cards; placeholder pages for Recipes, My Kitchen, Friends, Help and Find dinner.
- Tests for every new component and page (28 tests, 100% coverage).
- A custom `highlight` theme token for the tomato accent, because shadcn's `accent` is only the subtle hover background.
- `.github/prompts/fix-comments.prompt.md`: a reusable prompt that fetches the CodeRabbit review comments of a pull request through the GitHub MCP server, triages and fixes them, validates with typecheck, lint and tests, then replies to and resolves each thread. It never commits, pushes or starts a server unless the user asks.
- `.claude/commands/fix-comments.md`: a thin wrapper so Claude Code can run the same prompt as `/fix-comments <PR>`. The content stays in `.github/prompts/` so both tools share one source.

### Changed in 0.0.3

- Visual design decided: the **Fresh Basil** palette (herb green primary, tomato accent, cream background, with a dark mode) and the **Rubik** (headings) + **Nunito Sans** (body) font pairing, both with the Cyrillic subset for Bulgarian. The root layout loads only these two fonts.
- `AGENTS.md`, the Copilot instructions, the component rules and the component-creation skill now list shadcn/ui and `next-themes` as installed and require theme tokens instead of raw hex colors.
- `docs/Technical_documentation.md` section 11 (UI and design system) and the development plan are updated for the implemented design.
- The spell checker knows the word "Nunito".
- `docs/Development_plan.md` now tracks progress with checkboxes: every scope item (section 2, tagged with its milestone) and every milestone deliverable (section 4, now a checklist per milestone) has a box that is ticked when the feature is implemented. M0 and M1 are ticked. The rule is added to `AGENTS.md` and the documents agent, and to the definition of done.
- `fix-comments` prompt: allows the tests and docs a fix needs, checks that the local branch matches an explicitly given PR before editing, and defines a no-file-changes path that still replies to and resolves threads (CodeRabbit review on PR #4).
- `/fix-comments <PR> push` in Claude Code authorizes commit and push for that run only, so one command fixes, pushes, replies and resolves. Without `push` it still stops and gives the commit commands.
- Development plan: the M1 heading now says "done" to match its fully ticked checklist (CodeRabbit review on PR #4).

## [0.0.2] - 2026-11-26

### Added in 0.0.2

- Testing: Vitest, React Testing Library, jest-dom and user-event, with an 80% coverage threshold and a first smoke test.
- Git hooks: Husky with lint-staged (ESLint + Prettier on staged files) and commitlint (Conventional Commits).
- Prettier configuration and `format`, `format:check`, `typecheck`, `lint:fix`, `test`, `test:run` and `test:coverage` scripts.
- Agent setup: rewritten `AGENTS.md` and a `.github/` folder with `copilot-instructions.md`, agents (frontend, backend, tests, security, documents, git-operator), scoped instructions (components, routes, database, i18n, security) and skills (testing, component-creation).
- `docs/Roadmap.md` placeholder.
- First draft of `docs/Development_plan.md`: vision, v1 scope (accounts and profile, kitchen, recipe library, "What can I have for dinner?", languages, friends and sharing, help center), design direction, milestones M0 to M11, definition of done, risks, and open decisions.
- First draft of `docs/Technical_documentation.md`: stack, architecture, repository layout, workflow, testing, data model (tables and relationships), authentication and authorization, key flows (URL importer, ingredient matching, "What can I have for dinner?", sharing, translation, nutrition, images), external services, i18n, security, deployment, and open decisions.
- Database decision recorded: Postgres on Neon with Drizzle ORM (WebSocket `Pool` driver for transactions, Drizzle Studio for browsing data).
- `.mcp.json` configures GitHub's remote MCP server for Claude Code. The token is read from the `GITHUB_PERSONAL_ACCESS_TOKEN` environment variable and is never stored in the repo; documented in section 4.5 of `docs/Technical_documentation.md`.

### Changed in 0.0.2

- `@types/node` raised to v24 to satisfy Vitest's peer requirement.
- Agent rules now allow committing `.env.example` (placeholders only) while still forbidding secret-bearing env files.
- Changelog sub-headings are unique across the document (`Added in 0.0.2`, `Fixed in 0.0.3`, ...).
- Release procedure in the git-operator agent now pushes the release branch together with the tag, using an annotated tag and an explicit `git push origin <branch> vx.y.z` (`--follow-tags` skips lightweight tags).
- Agents must update this changelog whenever a change that matters is made.
- Code Spell Checker ignores Cyrillic text for now (`cSpell.ignoreRegExpList` in `.vscode/settings.json`); the Bulgarian dictionary is scheduled for milestone M2 in the development plan.
- `AGENTS.md` now requires documentation to be updated in the same change whenever the app changes.
- The definition of done in the development plan now limits the authentication requirement to user-facing handlers and states the webhook exception (signature verification).
- Testing skill and tests agent now cover shared-recipe reads (allowed for accepted friends, read-only) and test webhook handlers separately from user-session handlers (signature rejection, valid-signature processing, idempotent retries).
- Sharing data model: the copy link (`derived_from_recipe_id`, `derived_from_share_id`) is stored on the recipient's own copy instead of on the share record, and `recipe_shares.recipe_id` is nullable (`ON DELETE SET NULL`) so a share and its snapshot outlive the original recipe.
- Authorization rules now say shared recipes are read-only: a share never authorizes a write, and edits create or modify the recipient's own copy.
- All text now uses American English spelling (`color`, `organize`, `authorize`), and the rule is recorded in `AGENTS.md`.
- Route and security rules now exempt webhook handlers from user-session authentication and require signature verification before processing.

## [0.0.1] - 2026-11-26

### Added in 0.0.1

- Empty project skeleton (Next.js, React, TypeScript, Tailwind CSS).
- `docs/` folder with the project documentation:
  - `Development_plan.md` (placeholder)
  - `Technical_documentation.md` (placeholder)
  - `CHANGELOG.md`

[0.0.6]: https://github.com/Hombre2014/whatisfordinner/compare/v0.0.5...v0.0.6
[0.0.5]: https://github.com/Hombre2014/whatisfordinner/compare/v0.0.4...v0.0.5
[0.0.4]: https://github.com/Hombre2014/whatisfordinner/compare/v0.0.3...v0.0.4
[0.0.3]: https://github.com/Hombre2014/whatisfordinner/compare/v0.0.2...v0.0.3
[0.0.2]: https://github.com/Hombre2014/whatisfordinner/compare/v0.0.1...v0.0.2
[0.0.1]: https://github.com/Hombre2014/whatisfordinner/releases/tag/v0.0.1
