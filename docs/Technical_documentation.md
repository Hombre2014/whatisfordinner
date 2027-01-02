# Technical Documentation

Status: **draft for review.** This document describes how whatisfordinner is built. What is built and when is in [Development_plan.md](Development_plan.md); later ideas are in [Roadmap.md](Roadmap.md).

**How to read this document.** Each section is marked:

- **Implemented** — exists in the repository today.
- **Planned** — decided, not yet built or installed. Check `package.json` before relying on it.
- **Open** — not decided yet (also listed in [section 15](#15-open-decisions)).

Free-tier limits and third-party terms change. Figures below are noted as _unverified_ where they come from memory or secondary sources; check the provider's current page before depending on them.

## 1. Stack

| Area            | Choice                                                         | Status      |
| --------------- | -------------------------------------------------------------- | ----------- |
| Framework       | Next.js 16.4 (App Router), React 19.3, TypeScript (strict)     | Implemented |
| Styling         | Tailwind CSS 4.3                                               | Implemented |
| Package manager | pnpm 12                                                        | Implemented |
| Tests           | Vitest 5 + React Testing Library + jest-dom + user-event       | Implemented |
| Quality gates   | ESLint, Prettier, Husky, lint-staged, commitlint               | Implemented |
| Code review     | CodeRabbit                                                     | In use      |
| UI              | shadcn/ui (Radix base), plus restyled third-party blocks later | Implemented |
| Theme           | `next-themes` (light, dark, system), class-based               | Implemented |
| Fonts           | Rubik (headings) + Nunito Sans (body), via `next/font/google`  | Implemented |
| Auth            | Clerk (`@clerk/nextjs`, `@clerk/localizations`)                | Implemented |
| Database        | Postgres on Neon, Drizzle ORM                                  | Implemented |
| Validation      | Zod (Implemented), React Hook Form (Planned)                   | Partial     |
| i18n            | `next-intl` (`en`, `bg`)                                       | Implemented |
| Images          | Cloudinary                                                     | Implemented |
| HTML parsing    | `cheerio`                                                      | Planned     |
| Recipe types    | `schema-dts` (schema.org `Recipe`)                             | Planned     |
| Hosting         | Vercel (Hobby plan), Neon, Cloudinary                          | Planned     |

Next.js 16 differs from earlier versions (for example, `params` is a Promise and `middleware` was renamed `proxy`). Always read `node_modules/next/dist/docs/` before writing Next.js code.

## 2. Architecture

### 2.1 Overview

```mermaid
flowchart LR
  Browser["Browser<br/>(React, Tailwind, shadcn/ui)"] -->|pages, server actions| Next["Next.js on Vercel<br/>(Server Components, Route Handlers)"]
  Next --> Clerk["Clerk<br/>(identity)"]
  Next --> DB[("Neon Postgres<br/>via Drizzle")]
  Next --> Cloud["Cloudinary<br/>(images)"]
  Next --> Recipes["Recipe APIs<br/>TheMealDB, Spoonacular"]
  Next --> Nutri["Nutrition<br/>Edamam / USDA"]
  Next --> Trans["Translation<br/>Azure Translator"]
  Next --> Web["Recipe websites<br/>(URL importer)"]
```

### 2.2 Principles

- **Server first.** Pages are Server Components that read data directly. `'use client'` is used only for interactivity, as low in the tree as possible.
- **All external calls are server-side.** Browsers cannot fetch other sites' HTML (CORS) and API keys must stay secret. Route Handlers and Server Actions make every third-party call.
- **Logic in plain functions.** Business rules (importer, matching, ranking) live in `lib/` as pure, unit-testable functions. Actions and handlers stay thin.
- **Every query is scoped by user.** See [section 7](#7-authentication-and-authorization).
- **Providers behind interfaces.** Translation, nutrition and recipe sources each sit behind a small interface so a provider can be swapped when a free tier changes.

### 2.3 Request flow (user-facing mutation)

1. The browser submits a form that calls a Server Action.
2. The action authenticates the user (Clerk), validates input (Zod), and checks ownership.
3. It runs the work in a transaction when more than one write is involved.
4. It revalidates affected paths and returns a typed result: `{ ok: true, data }` or `{ ok: false, error }`.

Webhook requests (for example, Clerk user events) have no user session. They verify the provider's signature instead. See [section 7.3](#73-webhooks-implemented-in-007).

## 3. Repository layout

Files live at the repository root. There is no `src/` folder, and `@/*` maps to the root.

```text
app/                  routes, layouts, route handlers (App Router)
components/
  ui/                 shadcn/ui only (generated)
  <feature>/          custom components by feature (recipes, kitchen, friends, ...)
hooks/                custom hooks
lib/
  db/                 Drizzle schema and client
  users/              Clerk user mapping, user store, fallback sync
  recipes/            recipe store, form rules, scaling; import/ = the URL importer (later parsers, matching, ranking)
  net/                safe server-side fetching (SSRF protection): ip-guard, safe-fetch
  providers/          external API clients (recipes, nutrition, translation)
messages/             en.json, bg.json (UI strings)
drizzle/              generated migrations
__tests__/            page and cross-cutting tests (unit tests are co-located)
docs/                 project documentation
.github/              agent instructions, agents, skills, prompts
.husky/               git hooks
```

**Implemented today:** `app/[locale]/`, `components/` (`ui/`, `layout/`, `home/`, `auth/`, `recipes/`), `i18n/`, `messages/`, `proxy.ts`, `drizzle/` (migrations), `drizzle.config.ts`, `app/api/webhooks/clerk/`, `lib/` (`utils.ts` with the `cn()` helper, `page-metadata.ts`, `route-access.ts`, `db/`, `users/`, `recipes/`), `__tests__/`, `docs/`, `.github/`, `.husky/` and the config files (including `components.json` for shadcn/ui). The other folders are created as each milestone needs them.

## 4. Development workflow (Implemented)

### 4.1 Commands

| Command                             | Purpose                                    |
| ----------------------------------- | ------------------------------------------ |
| `pnpm dev`                          | Dev server                                 |
| `pnpm build` / `pnpm start`         | Production build / serve                   |
| `pnpm lint` / `pnpm lint:fix`       | ESLint                                     |
| `pnpm format` / `pnpm format:check` | Prettier                                   |
| `pnpm typecheck`                    | `tsc --noEmit`                             |
| `pnpm test`                         | Vitest in watch mode                       |
| `pnpm test:run`                     | Vitest, single run (CI)                    |
| `pnpm test:coverage`                | Coverage with 80% thresholds               |
| `pnpm db:generate`                  | Generate a migration from the schema       |
| `pnpm db:migrate`                   | Apply migrations (`DATABASE_URL_UNPOOLED`) |
| `pnpm db:studio`                    | Drizzle Studio                             |
| `pnpm db:seed-ingredients`          | Load the starter ingredient dictionary     |
| `pnpm db:backfill-ingredients`      | Read old ingredient lines (`-- --dry`)     |

Before finishing a change: `pnpm typecheck && pnpm lint && pnpm test:run`.

### 4.2 Git hooks

- `pre-commit`: lint-staged runs ESLint and Prettier on staged files.
- `commit-msg`: commitlint enforces Conventional Commits (`feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`, `perf`, `ci`, `build`, `revert`), a lower-case subject, no trailing period, and a header of at most 100 characters.
- Hooks are never bypassed with `--no-verify`.

### 4.3 Versioning and changelog

[Keep a Changelog](https://keepachangelog.com/en/1.0.0/) and [Semantic Versioning](https://semver.org/spec/v2.0.0.html). Sub-headings are unique per version (`Added in 0.0.2`). The version stays the same until a branch is merged; then the version in `docs/CHANGELOG.md` and `package.json` is stepped up together, and the release is tagged with an annotated tag `vx.y.z` (`git tag -a`). Pushing a release pushes the branch and the tag explicitly (`git push origin <branch> vx.y.z`), because `--follow-tags` skips lightweight tags.

### 4.4 Environment variables (Clerk and database variables Implemented; the rest Planned)

Real env files are git-ignored (`.env*` except `.env.example`, plus an explicit `.env.local` line). `.env.example` is committed with placeholder values only; copy it to `.env.local` and fill in the real values. So far it lists the two Clerk keys, the two database URLs and the Clerk webhook secret. Server-only variables never use the `NEXT_PUBLIC_` prefix.

| Variable                                                               | Used for                                                            | Scope  |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------- | ------ |
| `DATABASE_URL`                                                         | Neon pooled connection                                              | server |
| `DATABASE_URL_UNPOOLED`                                                | Migrations (direct, non-pooled connection)                          | server |
| `CLERK_SECRET_KEY`                                                     | Clerk server SDK                                                    | server |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`                                    | Clerk client SDK                                                    | public |
| `CLERK_WEBHOOK_SIGNING_SECRET`                                         | Verify Clerk webhooks                                               | server |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Image uploads and deletes                                           | server |
| `OPENFOODFACTS_CONTACT_EMAIL`                                          | Contact sent to Open Food Facts with each barcode lookup (optional) | server |
| `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`                                    | Image addresses (same value as the cloud name; not secret)          | public |
| `SPOONACULAR_API_KEY`                                                  | Recipe search                                                       | server |
| `THEMEALDB_API_KEY`                                                    | Recipe search (free test key is `1`)                                | server |
| `EDAMAM_APP_ID`, `EDAMAM_APP_KEY`                                      | Nutrition                                                           | server |
| `USDA_API_KEY`                                                         | Nutrition (alternative)                                             | server |
| `AZURE_TRANSLATOR_KEY`, `AZURE_TRANSLATOR_REGION`                      | Translation                                                         | server |

Exact names are confirmed when each integration is built.

### 4.5 GitHub MCP server (Implemented)

[`.mcp.json`](../.mcp.json) connects Claude Code to GitHub's official remote MCP server (`https://api.githubcopilot.com/mcp/`), so the agent can work with issues, pull requests and repository data. The file holds no secret: the `Authorization` header reads the `GITHUB_PERSONAL_ACCESS_TOKEN` environment variable of the developer's machine.

- This variable is a developer tool setting, not an app variable, so it is **not** in `.env.example` and the app never reads it.
- Create a fine-grained personal access token limited to the `whatisfordinner` repository (read and write for contents, issues and pull requests; read-only for metadata), set it as a user environment variable, and restart the editor.
- Claude Code asks for approval the first time it uses a project-scoped MCP server.
- Never paste the token into a file, a commit, an issue or a chat.

## 5. Testing (Implemented)

- Vitest with jsdom and React Testing Library; `vitest.config.mts` sets `globals: true`, resolves the `@/*` alias, and enforces **80%** thresholds for statements, branches, functions and lines.
- Unit tests are co-located (`Foo.tsx`, `Foo.test.tsx`); page and cross-cutting tests go in `__tests__/`.
- Query by role, label or text; use `userEvent`; mock every external service. Tests never touch the network or a real database.
- **Async Server Components cannot be rendered by Vitest.** Their logic lives in `lib/` and is tested there; whole-page behavior is covered later by end-to-end tests (**Open**: Playwright is the likely choice).
- Excluded from coverage: `components/ui/**` (generated) and `app/layout.tsx` (uses `next/font`).
- Details and templates: [.github/skills/testing/SKILL.md](../.github/skills/testing/SKILL.md).

## 6. Data model (`users` Implemented in 0.0.7, the first `recipes` and `recipe_ingredients` columns in 0.0.8, `recipes.is_favorite` in 0.0.9, `recipes.source_url` in 0.0.12, the ingredient model in 0.0.13; the rest Planned)

Postgres on Neon with Drizzle. Schema is defined in TypeScript (`lib/db/schema.ts`) and changed only through committed migrations (`drizzle-kit generate`). Data can be inspected with Drizzle Studio (`drizzle-kit studio`).

**Conventions:** `uuid` primary keys, `timestamptz` timestamps, `created_at` and `updated_at` on every table, every user-owned table has an indexed `user_id`.

### 6.1 Entity relationships

```mermaid
erDiagram
  users ||--o| profiles : has
  users ||--o{ recipes : owns
  users ||--o{ storage_items : stores
  users ||--o{ user_equipment : has
  equipment ||--o{ user_equipment : "is in"
  ingredients ||--o{ ingredient_names : "named by"
  ingredients ||--o{ recipe_ingredients : "used in"
  ingredients ||--o{ storage_items : "stored as"
  recipes ||--o{ recipe_ingredients : contains
  recipes ||--o{ recipe_equipment : needs
  equipment ||--o{ recipe_equipment : "needed by"
  recipes ||--o{ recipe_translations : "translated into"
  recipes |o--o{ recipe_shares : "shared as (optional)"
  recipe_shares |o--o{ recipes : "copied into"
  users ||--o{ friendships : "requests or receives"
  users ||--o{ recipe_shares : "sends or receives"
  recipes }o--o| recipes : "derived from"
```

### 6.2 Tables

**`users`** — mirror of the Clerk account so other tables can use foreign keys.
`id`, `clerk_user_id` (unique), `email`, `display_name`, `locale` (`en` or `bg`), timestamps. Created or updated by the Clerk webhook, with a fallback that creates the row from the Clerk session (`getOrCreateCurrentUser()`, built in 0.0.7; since 0.0.8 `requireCurrentUser()` calls it for the recipe pages and the add-recipe action). **Implemented in 0.0.7** (`lib/db/schema.ts`, migration `drizzle/0000_create-users.sql`). `clerk_updated_at` (Clerk's `updated_at` of the last snapshot applied, epoch when unknown, used to reject stale events). `display_name` is the Clerk full name, else the username, else the part of the email before the `@`. `locale` is set only when the row is created (default `en`), so a Clerk update never overwrites a language chosen in the app. Later tables will reference `users.id` with `ON DELETE CASCADE`, so a deleted Clerk user takes their data with them.

**`deleted_users`** — tombstones for deleted Clerk users: `clerk_user_id` (PK) and `deleted_at`, no personal data. **Implemented in 0.0.7** (migration `drizzle/0001_add-deleted-users.sql`). Clerk can deliver events late and out of order, so after `user.deleted` removes the `users` row, a delayed `user.created` or `user.updated` must not insert it again. Clerk ids are never reused, so a tombstone is kept forever.

**`profiles`** — one row per user; every field optional.
`user_id` (PK, FK), `diets` (text array), `allergies` (text array), `disliked_ingredient_ids` (uuid array), `excluded_ingredient_ids` (must never appear), `liked_ingredient_ids`, `liked_cuisines`, `avoided_methods` (for example `fried`), `preferred_methods`, `spice_level`, `max_prep_minutes`, `max_total_minutes`, `skill_level`, `household_size`, `default_servings`, `calorie_goal`, `protein_goal_g`, `carb_goal_g`, `fat_goal_g`, `unit_system` (`metric` or `imperial`). Preferences used for SQL filtering are real columns; anything free-form can go into a `preferences jsonb`. **Implemented in 0.0.18** (migration `drizzle/0013_add-profiles.sql`), with `created_at` and `updated_at`; no `preferences jsonb` was needed.

**`ingredients`** — the canonical ingredient dictionary, shared by all users.
`id`, `key` (unique, for example `chicken-breast`), `category` (produce, dairy, meat, ...), `parent_id` (for example `chicken-breast` → `chicken`), `is_staple` (salt, water, oil, ... assumed to be on hand).
**Implemented in 0.0.13** (migration `drizzle/0008_add-ingredient-model.sql`): `id`, `key` (unique) and `created_at` only. **`category` and `is_staple` implemented in 0.0.15** (migration 0009, values from `lib/ingredients/seed-meta.ts`); `parent_id` arrives with the dinner search (M7). Filled by `pnpm db:seed-ingredients` from `lib/ingredients/seed-data.ts` (about 270 common ingredients).

**`ingredient_names`** — every name an ingredient can have, per language.
`ingredient_id`, `locale` (`en` or `bg`), `name`, `is_plural`, `is_synonym`. This table makes matching language-independent: "пилешки гърди", "chicken breast" and "chicken breasts" all resolve to one ingredient.
**Implemented in 0.0.13:** `id`, `ingredient_id` (FK, `ON DELETE CASCADE`, indexed), `locale`, `name` (normalized: lower case, letters and digits, single spaces), `source` (`seed` or `user`) and `created_at`, with a unique constraint on `(locale, name)`: one spelling means one ingredient within a language. Singular and plural are both written out in the seed instead of flagged (`is_plural` and `is_synonym` were not needed). The seed uses `ON CONFLICT DO NOTHING`, so a `user` row (a correction, built with the pantry) is never overwritten.

**`equipment`** — planned as a catalog table. **Implemented in 0.0.16 without a table:** the standard list is `EQUIPMENT_KEYS` in `lib/equipment/catalog.ts` (16 appliances), with the names in `messages/*.json`, so it needs no seed.

**`user_equipment`** — what the user has (**0.0.16**, migration `drizzle/0010_add-equipment.sql`): `id`, `user_id` (`ON DELETE CASCADE`), `key` (a standard item) or `custom_name` (an item the user named), and `created_at`; each is unique per user. Migration `drizzle/0011_add-user-equipment-updated-at.sql` adds `updated_at`.

**`storage_items`** — what the user has.
**Implemented in 0.0.15** (migration `drizzle/0009_add-kitchen-storage.sql`): `id`, `user_id` (`ON DELETE CASCADE`), `location` (`fridge`, `pantry` or `freezer`), `ingredient_id` (nullable until matched, `ON DELETE SET NULL`), `name` (as entered), `quantity numeric(10,3)`, `unit`, `expires_on` (a date), `created_at` and `updated_at`, indexed by `(user_id, location)`. `barcode` arrives with the barcode scanning (Roadmap).

**`recipes`** — one row per recipe in a user's library.
`id`, `user_id`, `data jsonb` (the full schema.org `Recipe`, stored as-is), plus extracted columns for lists and filters: `name`, `language`, `source_url`, `origin` (`own`, `web` or `api`), `favorite`, `image_url`, `image_public_id` (Cloudinary), `prep_minutes`, `cook_minutes`, `total_minutes`, `derived_from_recipe_id` (nullable, `ON DELETE SET NULL`), `derived_from_share_id` (nullable, FK to `recipe_shares`, `ON DELETE SET NULL`), timestamps. The two `derived_from_*` columns live on the **recipient's own copy**, so recording where a copy came from only ever writes to a row the recipient owns.
Duplicate detection: planned as a unique `(user_id, source_url)`; **implemented in 0.0.12 as a plain index plus a check in the importer**, because a unique constraint would also forbid saving the same link by hand twice, which is allowed (a user may keep two versions of a recipe from one page).
Nutrition is stored in `data.nutrition` (`NutritionInformation`).
**Implemented in 0.0.8** (`lib/db/schema.ts`, migration `drizzle/0003_create-recipes.sql`): `id`, `user_id` (FK to `users`, `ON DELETE CASCADE`), `data jsonb` (typed with `schema-dts`), `name`, `language` (`en` or `bg`, one per recipe), `prep_minutes`, `cook_minutes`, `total_minutes` (prep plus cook), `created_at`, `updated_at`, and an index on `(user_id, created_at)` for the list. **Added in 0.0.9** (migration `drizzle/0004_add-recipe-is-favorite.sql`): `is_favorite boolean not null default false`. **Added in 0.0.11** (migration `drizzle/0006_add-recipe-image-public-id.sql`): `image_public_id text` (null when the recipe has no photo). There is **no `image_url` column**: the address is made from the cloud name and the public id (section 8.7), so there is one source of truth. **Added in 0.0.10** (migration `drizzle/0005_add-recipe-cuisine-and-diets.sql`): `cuisine text` (null when empty) and `diets text[] not null default '{}'`, copies of `recipeCuisine` and `suitableForDiet` for the library filters (section 8.10). **Added in 0.0.12** (migration `drizzle/0007_add-recipe-source-url.sql`): `source_url text` (null when the recipe has no link), the link in the comparable form of `normalizeSourceUrl` (not the link as written, which stays in `data.isBasedOn`), and the index `recipes_user_id_source_url_idx` on `(user_id, source_url)`. It is written by `createRecipe` and `updateRecipe` for every recipe, so manual recipes with a link are found too; recipes saved before 0.0.12 have none and are not found by the duplicate check until they are saved again. The other columns (`origin`, `image_*`, `derived_from_*`) are added by the feature that needs each one.

**`recipe_ingredients`** — parsed ingredients.
`recipe_id`, `position`, `original_text`, `ingredient_id` (nullable if unmatched), `name`, `quantity`, `unit`, `optional`. Needed because schema.org `recipeIngredient` is free text such as `"2 cups flour, sifted"`, which cannot be matched against a pantry. **This table is the key to "What can I have for dinner?".**
**Implemented in 0.0.8 (first part):** only `recipe_id` (FK, `ON DELETE CASCADE`), `position` and `original_text`, with the primary key `(recipe_id, position)`.
**Added in 0.0.13** (migration `drizzle/0008_add-ingredient-model.sql`): `quantity numeric(10,3)` and `quantity_max` (the upper end of a range), `unit text` (a key of `lib/ingredients/units.ts`), `name text`, `note text`, `optional boolean not null default false` and `ingredient_id uuid` (FK to `ingredients`, `ON DELETE SET NULL`, indexed). `original_text` is always kept as the author wrote it. `name IS NULL` means "not read yet", which is how `pnpm db:backfill-ingredients` finds the lines saved before 0.0.13. `createRecipe` and `updateRecipe` fill the columns on every save.

**`recipe_equipment`** — planned as a join table. **Implemented in 0.0.16** as the column `recipes.equipment` (`text[]`, like `diets`), a copy of the schema.org `tool` field in `recipes.data`.

**`recipe_translations`** — `recipe_id`, `locale`, `data jsonb` (translated name, ingredient lines, steps), `is_machine`, `is_edited`, timestamps. The original in `recipes.data` is never overwritten.

**`friendships`** — `id`, `requester_id`, `addressee_id`, `status` (`pending`, `accepted`, `rejected`), timestamps. Unique per user pair (in either direction).

**`recipe_shares`** — `id`, `recipe_id` (**nullable**, FK to `recipes`, `ON DELETE SET NULL`), `from_user_id`, `to_user_id`, `snapshot jsonb` (the recipe as it was when shared, including its images and attribution), `created_at`. A share is written only by the sender (created or revoked); the recipient never writes to it. Because `recipe_id` is optional and the snapshot is self-contained, a share survives deletion of the original recipe: Anna deleting her recipe sets `recipe_id` to null and Boris can still view the snapshot and save a copy. Deleting a share (revoking it) does not delete copies already made.

**`api_cache`** — `provider`, `cache_key`, `response jsonb`, `fetched_at`, `expires_at`. Protects free-tier quotas and respects provider caching terms.

### 6.3 Why `jsonb` plus columns

The full schema.org object stays compatible with recipe websites and other tools. Extracted columns keep lists, filters and sorting fast and indexable. The importer and the edit form write both in one transaction so they cannot drift apart.

## 7. Authentication and authorization

### 7.1 Authentication (Implemented in 0.0.6; the users table and webhook in 0.0.7)

Clerk handles sign-up and sign-in. Social login is not enabled for now.

- **Clerk dashboard settings** (Development instance, **Users → Configure → User & authentication**): email address required, password on, sign-up with a password, and **"Verify at sign-up" on with the emailed code** (re-enabled and tested in 0.0.7: the code email arrives and sign-up completes; the emailed link was unreliable in the Vivaldi test, so use the code). Phone, username, passkeys and social connections are off. The Production instance needs the same settings repeated when the app is deployed.
- **Provider:** `ClerkProvider` sits inside `<body>` in `app/[locale]/layout.tsx`. It gets the sign-in and sign-up URLs and the sign-out redirect with the locale prefix (`/en/sign-in`), and a `localization` from `i18n/clerk.ts` (Bulgarian uses `bgBG` from `@clerk/localizations/bg-BG` and English uses `enUS` explicitly, because Clerk ignores an `undefined` value, so switching from Bulgarian back to English would otherwise keep the Bulgarian text). Clerk marks localization as experimental, and it only translates Clerk's own forms and user menu.
- **Pages:** `app/[locale]/sign-in/[[...sign-in]]` and `app/[locale]/sign-up/[[...sign-up]]` render Clerk's ready-made `<SignIn />` and `<SignUp />` through `SignInPanel` and `SignUpPanel`, each in a `<Suspense>` as Cache Components requires. After signing in, the user goes back to the page they asked for, or to the home page.
- **Header:** `AuthControls` shows Sign in and Sign up links to visitors and Clerk's `UserButton` to signed-in users, using `<Show>` inside a `<Suspense>`. The language switcher is also in a `<Suspense>`, because on the catch-all sign-in routes the path is only known at runtime.
- **Route gating in `proxy.ts`:** Clerk's `clerkMiddleware` runs first (so `auth()` works in handlers). Visitors without a session who open `/recipes`, `/kitchen`, `/friends`, `/dinner` or `/profile` (in either language) are redirected to `/<locale>/sign-in?redirect_url=<path>`. Home, Help, sign-in and sign-up stay public. Everything else goes through the `next-intl` middleware. API routes skip the language redirect but still run Clerk. The path rules are plain functions in `lib/route-access.ts`.
- The proxy only gates **page navigation**. Server Actions and Route Handlers that touch user data must check authentication and ownership themselves (section 7.2).
- Clerk's free tier is 50,000 monthly retained users _(unverified; check Clerk pricing)_, far above what a friends-and-family app needs. User data lives in Clerk, so a local `users` row is kept in sync for foreign keys (section 7.3).

### 7.2 Authorization

- Every **user-facing** Server Action and Route Handler follows the same order: **authenticate → validate (Zod) → authorize → act → revalidate**.
- The proxy alone is never trusted; authentication is checked again in each handler.
- **Ownership authorizes writes.** Every query is scoped by the current user's id; a user id from the client is never trusted.
- **Shared recipes are read-only.** A share gives access to a snapshot. It never authorizes a write to the original or to the share record.
- **Copy on edit.** If a recipient wants to change a shared recipe, the app creates a new `recipes` row owned by the recipient with `derived_from_recipe_id` and `derived_from_share_id` set on the copy, then edits that copy. The share record itself is never updated.

### 7.3 Webhooks (Implemented in 0.0.7)

Webhook handlers (for example, Clerk user events) have no user session and are exempt from user authentication. They must:

1. Verify the signature on the **raw body** before anything else.
2. Validate the payload with Zod.
3. Process idempotently (providers retry), scoped to the user id in the verified payload.
4. Return 2xx quickly.

Webhook routes are public in `proxy.ts`: it only gates page navigation, and API routes skip the language redirect.

**Clerk user sync** (`app/api/webhooks/clerk/route.ts`):

- `verifyWebhook` (from `@clerk/nextjs/webhooks`, Svix) checks the signature with `CLERK_WEBHOOK_SIGNING_SECRET`. A bad signature gets `400` and nothing is processed or logged.
- `user.created` and `user.updated` upsert the `users` row by `clerk_user_id` (one `INSERT ... ON CONFLICT DO UPDATE`, so retries and races are safe). `user.deleted` deletes it. Other events get `200` and are ignored. A payload that fails Zod validation (including one with no email address) gets `400`.
- **Out-of-order events:** Clerk can deliver events late. `user.deleted` records a tombstone in `deleted_users` and deletes the row in one transaction; `user.created` and `user.updated` check the tombstone first and write nothing (still `200`, so Clerk stops retrying) when the user was deleted. All three paths take a per-user Postgres advisory lock (`pg_advisory_xact_lock`) inside the transaction, so a delete and a delayed update that arrive together are serialized. **Stale events:** `users.clerk_updated_at` stores Clerk's `updated_at` of the snapshot the row came from, and the upsert only updates when the incoming snapshot is newer (`ON CONFLICT ... DO UPDATE ... WHERE clerk_updated_at < incoming`, inside the locked transaction), so an older `user.updated`, a late `user.created` or a retry never overwrites fresher email or name data. Equal timestamps (a retry of the same event) change nothing. `updated_at` stays our own write time.
- The payload is read by `lib/users/clerk-user.ts` (the primary email address, else the first one) and written by `lib/users/user-store.ts`.
- **Fallback:** `getOrCreateCurrentUser()` (`lib/users/current-user.ts`) returns the signed-in user's row and creates it from the Clerk session if the webhook has not delivered it. The creation is insert-only (`insertUserIfMissing`, `ON CONFLICT DO NOTHING`, then it returns the stored row), so it never overwrites a newer row that a webhook stored between the fallback's lookup and its insert; it also returns `null` for a deleted user. It is meant to cover local development, where Clerk cannot reach `localhost`, and users who signed up before the webhook was registered. Since 0.0.8 it is used through `requireCurrentUser()` (`lib/users/require-user.ts`), which the recipe pages and the add-recipe action call, so a user's row is created the first time they open a recipes page, with or without webhook delivery. Signing in alone creates no row.
- **Open: register the endpoint after the first deploy.** In the Clerk dashboard, **Developer → Webhooks**, add `https://<your-domain>/api/webhooks/clerk`, subscribe to `user.created`, `user.updated` and `user.deleted`, copy the signing secret into `CLERK_WEBHOOK_SIGNING_SECRET` (in Vercel and in `.env.local`), and send a test event. Real delivery is untested until then; the handler is covered by unit tests with a mocked signature check.

Full rules: [.github/instructions/security.instructions.md](../.github/instructions/security.instructions.md) and [routes.instructions.md](../.github/instructions/routes.instructions.md).

## 8. Key flows (adding a recipe by hand Implemented in 0.0.8; editing, deleting and favorites in 0.0.9; library search and filters in 0.0.10; photos and servings scaling in 0.0.11; the URL importer in 0.0.12; RDFa and microdata in 0.0.14; the kitchen (fridge, pantry, freezer and the correction screen) in 0.0.15; equipment in 0.0.16; the rest Planned)

### 8.1 URL importer (Implemented in 0.0.12; RDFa and microdata in 0.0.14)

The page is `/recipes/import` ("Add from a link", linked from the library next to "Add recipe"). The import saves the recipe straight away and opens it; the user fixes anything with the normal edit form (there is no review step). `importRecipeAction` (`app/[locale]/recipes/import/actions.ts`) runs, in this order:

1. **Authenticate and validate the form** (`requireCurrentUser`, then `checkImportForm`): a web link (`http` or `https`, at most 2000 characters, no `user:password@`), or pasted page HTML (at most 2 MiB, counted in UTF-8 bytes, so Cyrillic counts two a character; the form keeps the pasted text itself and the server never sends it back, so a retry carries one copy and stays under the 3 MB form body). A link is required unless HTML is pasted; with pasted HTML the link is optional and only kept as the source.
2. **Look for a duplicate** before downloading anything: `findRecipeBySourceUrl` compares the link in its normalized form (`normalizeSourceUrl`: fragment and tracking parameters (`utm_*`, `fbclid`, `gclid`, ...) removed, host in lower case, `http` and `https` treated alike, remaining parameters sorted, trailing slash removed) with `recipes.source_url` of the same user. A duplicate shows "You already have a recipe from this page" with a link to it. The address after redirects is compared too, and it is the address that is stored as the recipe's source link (so importing that final address later is found as a duplicate; importing the first address again downloads the page once and then finds it). A failed lookup is answered as "save failed" with what was typed, not as an unhandled error.
3. **Fetch the page** with `safeFetch` (section 12): at most 2 MB, only `text/html` or `application/xhtml+xml`, 10 seconds in all. The text is decoded in the charset of the header or the first bytes of the page (`decodePage`; many Bulgarian sites still use windows-1251).
4. **Find the `Recipe`** (`extractJsonLdBlocks`, `findRecipeNode`): every `<script type="application/ld+json">` is cut out of the text (no HTML parser is installed; the scan moves forward only, so a hostile page cannot make it slow) and parsed as JSON; the recipe may be the block itself, an item of a list, inside `@graph`, or nested in another object, and `@type` may be a text or a list. **Second source (0.0.14):** when the page has no such recipe, `findMarkupRecipeNode` reads the inline markup. An element with `typeof` (RDFa) or `itemscope` (microdata) whose type is `Recipe` is the recipe; only schema.org types count: `schema:Recipe`, `https://schema.org/Recipe`, or a bare RDFa term under a schema.org `vocab` (or with no vocabulary set). A type of another vocabulary that ends in `Recipe` is skipped. Its properties come from `property` or `itemprop` (one element may carry several names), with the prefix removed. A property's value is its `content` attribute; otherwise the `datetime` of a `time`, the address of a picture, media or link, or its visible text (entities decoded, white space collapsed). A nested item is an object of its own that keeps its schema.org `@type` (so a `HowToSection` name is read as with JSON-LD), a list (`ol`, `ul`) gives one value per item, and a second element with the same name makes a list. The page is read by `parseHtmlTree` (`html-tree.ts`): one forward pass into a small element tree, limited to 20,000 elements and 64 levels, that drops scripts and styles and closes `li`, `dt`, `dd`, `td`, `th`, `tr`, `option` and `p` the way a browser does: a start tag closes the nearest open element of its kind, even with a paragraph open inside it, and the search stops at a nested list, table or definition list, so their items are kept apart. The reader adds no dependency; JSON-LD still wins when the page has both.
5. **Map and validate** (`mapRecipe`): JSON-LD allows a text, a list or an object almost everywhere, so every field is read defensively, tags are removed and entities decoded (`htmlToLines`; the text is only ever rendered by React), over-long texts are cut to the form's limits, and the result must pass `recipeInputSchema`, the same Zod schema as the recipe form. Details: instructions may be one text, a list of texts, `HowToStep` objects or `HowToSection` objects (the section name is put in front of its first step); times are ISO 8601 durations in whole minutes (a page that gives only a total time has it stored as the cook time, because the total is always prep plus cook); servings come from `recipeYield` (first whole number); category and cuisine take the first item of a list; keywords, diets and nutrition are read like the stored JSON-LD (grams of sodium become milligrams). The language is `inLanguage`, else the `lang` of the page's `<html>` tag, when it is `en` or `bg`; otherwise the language of the user's screen. A recipe without a name, an ingredient or a step, or with more than 100 ingredients or steps, is refused (`invalidRecipe`).
6. **Copy the photo** (`copyRecipeImage`), when the recipe has one: the address is made absolute against the page and fetched with `safeFetch` (at most 5 MB, `image/*`), must really be a JPEG, PNG or WebP by its first bytes, and is uploaded with the same code as a photo from the form (`storeImage`) with the incoming transformation `c_limit,w_1600,h_1600`, so Cloudinary shrinks it before it is stored. When any step fails, the recipe is imported without a photo. The original address is not kept (site image addresses change).
7. **Save** with `createRecipe` in one transaction, like a recipe written by hand; the link is stored as `isBasedOn` in the JSON-LD and normalized in `recipes.source_url`. When the save fails, the copied photo is deleted again (`discardUnsavedPhoto`, which first asks whether a recipe points at it). The recipe page shows the source site as a link (already built for the form's source field).

**Errors the user sees** (`Recipes.import.errors`): link missing or not a web link; duplicate; "could not be opened" (a blocked address, an unknown host, a refused connection and too many redirects all give this one answer, so the app never reveals which internal addresses exist); timeout; the site refused (HTTP error status); not a web page; too large; no recipe on the page; a recipe that cannot be used; save failed. After "could not be opened", timeout, refused, no recipe and unusable recipe, the "paste the page's HTML instead" section opens.

**Paste fallback.** Some sites (for example behind Cloudflare) block requests from a server. The user can then open the page in the browser, copy its source and paste it. Steps 4 to 7 run on the pasted text unchanged (the picture is still fetched by the server from the address in the recipe, with the link as the base for a relative address).

**Known limits of the markup reader (0.0.14).** Only the first `Recipe` item is read. `itemref` (microdata) and linked items (RDFa `resource`, `about`) are not followed, and a link element's text is used only when it has no address. Two fallbacks cover pages that mark up only part of the recipe. (1) An ingredient takes the text of its whole row (the nearest `li` or `tr`), because the quantity often sits outside the element marked as the ingredient, unless the element gives its own `content`. (2) When the recipe marks no steps, the first `ol` in the recipe (not inside a nested item) gives the steps, one per item. Both are guesses for pages like the example, so a page with an unusual layout can still import the wrong text; the user fixes it in the edit form. A recipe with no usable name, ingredients or steps is still refused (`invalidRecipe`). The test fixture `lib/recipes/import/fixtures/supichka-rdfa.html` is a cut of that page; the Prettier check skips the fixtures folder.

**Not built yet** (see [Roadmap.md](Roadmap.md)): importing several links, a bookmarklet, a throttle per user, "re-import". Each ingredient line is stored as written (`original_text`) and also parsed into quantity, unit, name and note, and linked to the ingredient dictionary when it matches (8.2, implemented in 0.0.13). Importing goes through `createRecipe`, so the same parsing applies to imported recipes. The route has no `maxDuration`; a whole import (page, photo, upload) normally takes a few seconds and is bounded by the 10 second page deadline plus the photo steps.

**Code:** `lib/net/` (`ip-guard.ts`, `safe-fetch.ts`), `lib/recipes/import/` (`decode-page`, `extract-json-ld`, `extract-markup-recipe`, `html-tag`, `html-text`, `html-tree`, `map-recipe`, `read-recipe-page`, `import-image`, `import-form`), `lib/recipes/normalize-source-url.ts`.

### 8.2 Ingredient parsing and matching (Implemented in 0.0.13; the pantry side Planned)

No library: our own rules, in `lib/ingredients/`, because the lines are English and Bulgarian and every part is optional.

1. **Parse** (`parse-ingredient.ts`, `parseIngredientLine(line)`): a pure function that never throws. It returns `quantity`, `quantityMax`, `unit`, `name`, `note` and `optional`; the original line is kept next to them.
   - Amounts: integers, decimals with `.` or `,`, fractions (`1/2`), mixed numbers (`1 1/2`), vulgar fractions (`½`, `1½`), ranges (`2-3`, `2 to 3`, `1 или 2`) and attached units (`500g`). "a", "an", "one", "една" before a unit count as 1, "half" as 0.5; "about" and "около" are dropped. A quantity must be above 0 and at most 1,000,000.
   - Units (`units.ts`): a typed list of about 40 keys with English and Bulgarian spellings (`tbsp`, `ст.л.`, `чаша`, ...), kept as written, **no conversion** (a tablespoon is not the same everywhere, and a cup of flour is not a cup of sugar). Ambiguous spellings (`t`, `T`, `c`, `in`, `сл`) are left out on purpose. A line with no number may start with a unit only for the "by eye" units (`pinch`, `clove`, `щипка`, ...). A unit is not read when nothing would be left for the name.
   - Notes: text in parentheses and everything after the first comma (not inside a number such as `1,5`) go to `note`; a trailing "to taste", "по вкус", "for serving", ... too. "optional", "по желание" and similar set `optional`.
   - Anything it cannot read stays in `name` (never empty); if nothing at all can be read, every other field is empty and `name` is the cleaned line.
2. **Match** (`ingredient-matcher.ts`, `createIngredientMatcher(entries).match(name, locale)`): normalize (NFC, lower case, letters and digits), then try, in order, each form in the recipe language and then in the other one: the name as it is, then its **ends, longest first**. At each length the end as written is tried, then the end with the descriptors left out ("fresh", "chopped", "large", "пресен", "нарязан", ...; "ground" is kept, "ground beef" is its own ingredient). So the longest known name wins: "extra virgin olive oil" → "olive oil" (the head noun is last), "fresh minced beef" → "minced beef", "ground lean beef" → "ground beef", not "beef". The last word is also tried in its English singular form (`tomatoes` → `tomato`, `berries` → `berry`, `leaves` → `leaf`). Bulgarian forms are spelled out in the dictionary. No match gives `ingredient_id = null`; the line is still saved.
3. **Dictionary** (`ingredient-dictionary.ts`): `getIngredientMatcher()` loads every name from `ingredient_names` and caches it for 5 minutes per process. If the load fails it returns `null`, so saving a recipe never fails because of it; the lines are saved unlinked. The next save of that recipe tries the match again, and it links the line only if the dictionary is available and has the name. The backfill refuses to run without the dictionary and writes nothing. A line whose name matches no entry is marked read with `ingredient_id` null; that is a real "unknown ingredient", and it stays unlinked until the dictionary gains the name and the recipe is saved again.
4. **Where it runs:** `createRecipe` and `updateRecipe` read the lines before the transaction (`readIngredientColumns`) and write the columns with the line. Importing a recipe goes through `createRecipe`, so it is covered too.
5. **Scripts** (run by the user, like `db:migrate`; they read `.env.local`): `pnpm db:seed-ingredients` (idempotent; reports how many ingredients and names were new) and `pnpm db:backfill-ingredients` (reads only lines with `name IS NULL`; `-- --dry` counts without writing; run the seed first so the lines get linked).
6. Done in 0.0.15 (M5): the correction screen, where a `user` name row teaches the dictionary (section 8.12). Later (M7): hierarchy matching ("a pantry `chicken` can satisfy `chicken-breast` only if the user allows it"), and the search itself.

The dictionary is a start, not a finished list. Quality of this step decides how good "What can I have for dinner?" feels, so it gets the most test cases.

### 8.3 "What can I have for dinner?"

1. **Input:** ingredient source (fridge and pantry, a custom list, or both) and optional filters (maximum time, diet, equipment). Profile preferences are the defaults and can be turned off per search.
2. **Own library first (SQL):** for each recipe, count required ingredients present in the user's list. Staples (`is_staple`) count as present. Exclude recipes containing allergens or disliked ingredients, recipes over the time limit, and recipes needing equipment the user lacks (or flag them).
3. **Online sources:** TheMealDB and Spoonacular `findByIngredients`, only when requested or when the library has too few good matches. Results are cached in `api_cache`.
4. **Rank** by coverage = `matched required ingredients / total required ingredients`, then by fewest missing ingredients, then by profile preference matches. Each result shows "you have 8 of 10" and the missing items.
5. **Save:** an online result can be saved to the library in one click, turning it into a `recipes` row (`origin = 'api'`).

### 8.4 Sharing and copy on edit

1. Anna sends a friend request; Boris accepts or rejects it (`friendships.status`).
2. Anna shares a recipe with an accepted friend: a `recipe_shares` row stores a **snapshot** of the recipe at that moment.
3. Boris views the snapshot read-only.
4. When Boris saves or edits, a new `recipes` row is created for Boris with `derived_from_recipe_id` pointing at Anna's recipe and `derived_from_share_id` pointing at the share. These are stored on Boris's copy; `recipe_shares` is not modified. To find out whether Boris already saved a share, query his own recipes by `derived_from_share_id`. Boris edits only his copy.
5. Later edits or deletion of Anna's original do not change Boris's copy or the snapshot. If the original is deleted, the share stays (`recipe_id` becomes null) and the snapshot remains viewable; the "Based on Anna's recipe" link on Boris's copy falls back to plain attribution text. A "the original was updated" notice is a possible later feature.

### 8.5 Translation

1. When a user opens a recipe in a language other than its `language`, the server looks for a matching `recipe_translations` row.
2. If none exists, it translates the name, ingredient lines and steps with the translation provider and stores the result (`is_machine = true`).
3. The UI labels the text as machine translated and lets the user edit it (`is_edited = true`).
4. The first provider is **Azure Translator**, behind a small interface so Google Cloud Translation or DeepL can replace it. The free tier is about 2 million characters per month for Azure, 500,000 for Google and DeepL _(unverified; check each provider)_. A recipe is roughly 2,000 to 3,000 characters.

### 8.6 Nutrition

Nutrition is stored in the schema.org `nutrition` field so it stays standard. Imported recipes keep their own values when present. Otherwise the server calculates it from the ingredient lines with Edamam's Nutrition Analysis API (attribution required) or by summing USDA FoodData Central values (free, more work) — **Open**. Results are cached with the recipe.

### 8.7 Images (Implemented in 0.0.11)

One photo per recipe, optional. A gallery of several photos is on the roadmap.

1. **The browser shrinks the photo first.** `RecipeImageField` (a Client Component in the recipe form) shows a green **Choose photo** button with an upload icon ("Choose another photo" once there is one) instead of a bare file input, which looks like a text field: the native input is visually hidden (`sr-only`, still focusable, so the keyboard and screen readers work) and the button is its `<label>`, so a click opens the picker. **Clear the chosen photo** and **Delete photo** are red buttons. The field passes the chosen file to `shrinkImage` (`lib/images/shrink-image.ts`): it decodes the file with `createImageBitmap` (turned upright the way the camera held it), scales it down so the long side is at most 1,600 px (never up), paints white behind it (a transparent PNG would turn black) and saves a JPEG at quality 0.85, which is a few hundred kilobytes. Redrawing also drops the camera's metadata, such as where the photo was taken. The form waits while this runs (the Save button is disabled) and keeps the small copy in its own state, outside the fields that are rebuilt after every submit with mistakes in it, because a file input cannot be filled in again. On submit the form replaces the `image` field with the small copy. Choices are numbered, and only the newest one may change anything: if the user picks photo A and then photo B before A is ready, A's late result is ignored and the busy state ends only when B is done. Clearing the photo (or emptying the picker) drops work in flight and also resets the native file input, because an input that still holds the old file does not fire `change` when the same file is chosen again. A file the browser cannot decode (an unknown format) shows a message and sends nothing. This step is an optimization for the user and for Vercel's request limit; **the server does not rely on it**.
2. **The server checks again and uploads.** `createRecipeAction` and `updateRecipeAction` call `prepareRecipePhoto` (`lib/recipes/recipe-photo.ts`) only **after** the text of the form passed validation, so a form with mistakes in it uploads nothing. `updateRecipeAction` also checks that the user owns the recipe (`ownsRecipe`) before the upload, so a request for someone else's recipe costs no upload; `updateRecipe` checks the owner again in the write. It checks the size (at most 2 MB, before the file is read into memory) and the real type from the first bytes (JPEG, PNG or WebP; `detectImageType` in `lib/images/image-file.ts`; the file name and the type the browser reports are never used, and SVG is refused because it can carry scripts). Then `uploadImage` (`lib/images/cloudinary.ts`) posts it to `https://api.cloudinary.com/v1_1/<cloud>/image/upload` as multipart with the folder `whatisfordinner/recipes` and a **random public id made on the server**, signed with SHA-1 over the sorted `name=value` pairs plus the API secret (Cloudinary's documented default; `signParams` is tested against the example in their docs). No SDK and no new package: it is `fetch` and Node's `crypto`, with a 15-second timeout. Any failure becomes a generic error with nothing logged, because the details can carry the account keys. `next.config.ts` sets `serverActions.bodySizeLimit` to 3 MB (the default is 1 MB), which stays under Vercel's 4.5 MB function limit.
3. **The photo and the recipe stay together.** The recipe row stores `image_public_id`, and `data.image` holds the delivery address so other tools that read the JSON-LD see the picture. `createRecipe` and `updateRecipe` write both in the same transaction. If saving the recipe throws after the upload, the action calls `discardUnsavedPhoto`, which deletes the new photo only after asking the database whether a recipe of the user points at it (`userHasImage`): a commit can succeed and its answer get lost (the Neon driver's `commit` is awaited inside the transaction, so a connection that drops at that moment rejects although the data is stored). If the database cannot answer, the photo is kept, because an unused file costs nothing and a recipe with a missing picture does. If the recipe is not found, nothing was written, so the photo is deleted directly. `updateRecipe` takes an `ImageChange` (`keep`, `remove` or `set`) and returns the id of the photo it replaced or removed, so the action deletes the old photo from Cloudinary only **after** the change is saved. The builder of the JSON-LD has no `image` key, so an edit that does not touch the photo keeps the stored one. A new photo wins over a removal. In the edit form a red "Delete photo" button opens a confirmation dialog (the same `AlertDialog` as deleting a recipe); confirming only marks the photo for removal (the hidden field `removeImage=1`), hides it, and shows "The photo will be removed when you save." with an **Undo** button, so nothing changes in the database or in Cloudinary until the form is saved, and leaving the page keeps the photo. `deleteRecipe` returns the photo id, and the delete action removes the photo after the row is gone. Deleting from Cloudinary never throws: a photo that could not be deleted is only an unused file.
4. **Showing it.** Every photo is shown with `next/image` and a custom loader (`images.loader: 'custom'` and `loaderFile` in `next.config.ts`; `lib/images/cloudinary-loader.ts`). The loader turns a public id and a width into `https://res.cloudinary.com/<cloud>/image/upload/f_auto,q_auto,w_<width>/<public id>`, so Cloudinary picks the format, quality and size, and **Vercel's own image optimizer, with its quota, is not used**. The cloud name for the loader comes from `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` (not a secret: it is in every image address). Cards show the photo in a 4:3 box (a plain placeholder icon when there is none, and no alt text, because the card's link already names the recipe); the detail page shows a large photo first (a 4:3 box, at most 42 rem wide), with the recipe name as its alt text. **The whole photo is always shown** (`object-contain`, on a plain background): a portrait photo gets empty bars at the sides instead of losing its top and bottom, in the cards, on the recipe page and in the form's preview.
5. **Not set up.** If the three server variables are missing, `getCloudinaryConfig` is `null`, the form answers "Photos are not available right now, so nothing was saved. Remove the photo to save the recipe without it.", and the rest of the app works.
6. **Cloudinary free plan** (checked in the [pricing docs](https://cloudinary.com/documentation/pricing.md) on 2026-12-04): 25 credits a month, shared by storage, bandwidth and transformations (1 credit is about 1 GB of storage, 1 GB of bandwidth or 1,000 transformations), a 10 MB limit per image, soft limits. A real upload, delivery and delete were checked against the account once.
7. **Known limits.** The importer's image copy (0.0.12, section 8.1) uses the same upload code. Images of recipes that disappear when a user is deleted (the Clerk webhook cascade) are not cleaned up yet, and a deleted image can still be served for a while from Cloudinary's CDN cache (the delete does not ask for invalidation). A browser that cannot decode HEIC (anything but Safari) shows "choose a JPEG, PNG or WebP file". One photo has no separate alt text; the recipe name is used. **A photo address is the access key.** The delivery address (`res.cloudinary.com/<cloud>/image/upload/...`) is not signed, so anyone who holds it can see that picture, even without access to the recipe. The public id is a random UUID made on the server, so it cannot be guessed or listed, and the app only puts it on pages the viewer may open. This is a documented exception to the ownership rule (see `.github/instructions/security.instructions.md`); the alternative, signed expiring addresses with authenticated delivery, is on the roadmap. **Failed or unreadable uploads:** `uploadImage` knows the public id it asked for, so when the outcome is uncertain (timeout, dropped connection, an answer that cannot be read or is too large) it makes a best-effort delete of that id before it fails; the answer is read with a 64 KB limit and redirects are refused. **No public cloud name:** while `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` is not set, `RecipeImage` shows nothing and the cards show the placeholder (`canShowPhotos`), because a photo then has no address.

### 8.8 Adding a recipe by hand (Implemented in 0.0.8)

1. `/recipes/new` renders `RecipeForm` (a Client Component using `useActionState`; the server action is passed in as a prop). Ingredient and step rows are added and removed in the browser (`RecipeRowFields`); blank rows are dropped on the server. The browser's own validation is off (`noValidate`) so errors come back in the page language.
2. `createRecipeAction` (`app/[locale]/recipes/new/actions.ts`) runs in this order: `requireCurrentUser()` (authenticate; creates the `users` row if needed), read the form (`readRecipeForm`), validate with Zod (`validateRecipeForm`), `createRecipe` (one transaction: the `recipes` row, whose `data` is the schema.org JSON-LD from `buildRecipeJsonLd`, then the `recipe_ingredients` rows), `revalidatePath`, `redirect` to `/<locale>/recipes/<id>`. The owner is always the signed-in user; nothing about the owner comes from the form. The page language comes from a hidden field and is checked against the supported locales.
3. A rejected form returns `{ errors, formError, values, attempt }`: one error code per field (`required`, `tooLong` or `invalid`, shown as a translated message), the typed text, and a counter that remounts the fields so they are filled in again. A failed save returns `formError: 'saveFailed'` and logs nothing, because an error can contain the recipe text.
4. Limits (`lib/recipes/recipe-input.ts`): name 200 characters, 100 ingredients of 300 characters, 100 steps of 2,000 characters, times 0 to 10,080 minutes, servings 1 to 1,000.
5. Reading: `/recipes` lists the user's recipes, newest first, 20 per page (`listRecipes(userId, page)`, `RECIPE_PAGE_SIZE`). The page number comes from `?page=` and is parsed by `parsePage`, which accepts only whole numbers from 1 to `MAX_PAGE` (9999) and gives page 1 for anything else. `listRecipes` offers no next page after `MAX_PAGE`, so a link never points at a page that is refused (the limit is far beyond a personal library). The query asks for one row more than the page holds; that extra row only tells whether a next page exists, so there is no count query. The order is `created_at` then `id`, so recipes created at the same moment never move between pages. The list shows Previous and Next links only when there is another page, and a page past the end says so and links back; `/recipes/[id]` shows one (`getRecipe`). Every query is scoped by the user's id. An id that is not a UUID, a missing recipe and another user's recipe all show the same not-found page, so the app never reveals that a recipe exists. The lookup needs the session, which is only known at request time, so it runs after the response has started streaming: the HTTP status stays 200 (Next.js adds a `noindex` tag), not 404. That is fine for a page behind sign-in; a real 404 would need a database check in `proxy.ts`, which Next.js advises against. The steps and the yield are read back from the stored JSON-LD and validated, not trusted.
6. Both pages are async Server Components inside `<Suspense>` (they read the signed-in user, which Cache Components needs at request time). Logic lives in `lib/recipes/` and `lib/users/`; the wrappers are thin and are covered by end-to-end tests later.

**Not built yet:** the ingredient dictionary. Editing, deleting, favorites and the extra schema.org fields are in section 8.9; search and filters are in section 8.10; photos in 8.7 and servings scaling in 8.11.

### 8.9 Editing, deleting, favorites and the extra fields (Implemented in 0.0.9)

1. **The extra fields.** All optional, kept only in `recipes.data` (no new columns until a filter needs one; 0.0.10 added `cuisine` and `diets`, see section 8.10): `description`, `recipeCategory`, `recipeCuisine`, `keywords` (a comma-separated string in JSON-LD, a list in the code), `suitableForDiet` (the 11 schema.org `RestrictedDiet` values, written as `https://schema.org/VeganDiet` and so on), `nutrition` (per serving: calories, protein, carbohydrates, fat, saturated fat, fiber, sugar, sodium; schema.org keeps them as text with a unit, such as `"12 g"` or `"250 calories"`) and `isBasedOn` (a link to the original recipe). Limits (`recipe-input.ts`): description 2,000 characters, category and cuisine 100, up to 20 keywords of 50, nutrition 0 to 100,000, link 2,000. Category and cuisine are free text for now; they get normalized when the filters are built. Diet, nutrition and source sit in folded `<details>` sections (`RecipeFormSection`) that open when they hold a value or an error, so an error is never hidden.
2. **Reading them back.** `readRecipeDetails` validates every stored fact (other tools and later importers write the same column): text where text is expected, diet names matched against the known list, nutrition read as the first number in the text, and a link kept only when it is an `http` or `https` URL. The source link is never fetched (no SSRF risk); it is shown as a link to a new tab with `rel="noopener noreferrer"`.
3. **Edit.** `/recipes/[id]/edit` loads the recipe with `getRecipe` (missing or someone else's: not-found page), turns it into form text with `recipeToFormValues`, and shows `RecipeForm` with a `recipe` prop. `updateRecipeAction` has the recipe id bound by the page (`bind(null, id)`) and runs: `requireCurrentUser()`, read and validate the form, `updateRecipe`, `revalidatePath` for the list and the recipe, `redirect` to the recipe. `updateRecipe` is one transaction: lock the row (`SELECT ... FOR UPDATE`, scoped by recipe id **and** owner), merge the new JSON-LD into the stored JSON-LD (`mergeRecipeJsonLd`: fields the form does not manage, such as an image from a later import, are kept; a field the user cleared is dropped), update the row and `updated_at`, delete and re-insert the ingredient lines. Two saves at the same moment run one after the other; the last save wins.
4. **Delete.** "Delete" on the detail page opens an `AlertDialog` (focus starts on "Keep recipe"; Escape closes it). Confirming sends a form with the recipe id and the page language to `deleteRecipeAction`: authenticate, validate the id as a UUID, `DELETE ... WHERE id AND user_id` (the ingredient lines go with it through `ON DELETE CASCADE`), `revalidatePath`, `redirect` to the library. A recipe that is already gone (another tab, a double click) is not an error.
5. **Favorites.** `recipes.is_favorite` (migration `0004`). `FavoriteButton` is a plain form with hidden fields (recipe id, language, and the **new** state), so it works without client-side JavaScript; the button keeps one name ("Favorite: Tomato soup") and `aria-pressed` says whether it is on. `setFavoriteAction` validates the id and the state (`true` or `false`), calls `setRecipeFavorite` (scoped by owner; it does not touch `updated_at`, because a favorite is not an edit) and refreshes the list and the recipe. `/recipes?favorites=1` shows only favorites (`parseFavoritesFilter`: only `1` turns it on); the filter stays on while moving between pages. Only a user's own recipes can be favorites; a friend's shared recipe (M8) will need its own table.
6. **Rules that hold for all three actions.** The owner always comes from the session, never from the form. The recipe id is checked as a UUID before the database is asked. Another user's recipe behaves exactly like a missing one.

**Not built yet:** the ingredient dictionary.

### 8.10 Library search and filters (Implemented in 0.0.10)

1. **State is in the URL.** `/recipes?q=tomato+soup&time=30&diet=VeganDiet&cuisine=Italian&favorites=1&page=2`. Nothing is kept in the browser, so results can be bookmarked and shared. `parseRecipeFilters` (`lib/recipes/recipe-filters.ts`) reads the query with strict rules: a time must be one of 15, 30, 60 or 120, a diet one of the 11 known diets, a cuisine non-blank and at most 100 characters, `favorites` only `1`; anything else, or a parameter given twice, is ignored, so a made-up link shows the plain library. `libraryHref` builds the link for a set of filters and a page, and the same function is used for the tabs, the page links and "Clear", so every link keeps what is on.
2. **The form.** `RecipeSearchForm` is a plain `<form method="get">` **without an `action`**: the browser sends it to the same page with the new query and drops `page`, so it needs no client JavaScript and no locale handling. It has a search box, three selects (time, diet, cuisine), a Search button and, when something is on, a "Clear search and filters" link (which keeps the favorites tab). The All and Favorites tabs are links that keep the search; when the favorites tab is on, a hidden field keeps it on while the form is sent. A blank select is sent as an empty value (`time=`), which is read as "off".
3. **Search.** The text is split on spaces into at most 5 words of at most 50 characters. **Every word** must appear in the recipe name **or** in at least one ingredient line (`recipe_ingredients.original_text`), matched with `ILIKE '%word%'` (an `EXISTS` subquery for the ingredients). The characters `\`, `%` and `_` are escaped, so a word is matched as plain text. The Neon database uses UTF-8 with the `C.UTF-8` collation, where `ILIKE` ignores the case of Latin and Cyrillic letters alike (checked in 0.0.10). There is no index and no `pg_trgm`: the query is already limited to one user's rows, which is small for a personal library. Search is not fuzzy and does not know that "пилешко" and "chicken" are the same.
4. **Filters.** Time: `total_minutes <= N`, so a recipe without a time is hidden while the filter is on. Diet: the new `recipes.diets` column (`text[]`, not null, default empty) must contain the chosen diet (`@>`). Cuisine: the new `recipes.cuisine` column (`text`, null when empty), compared as `lower(cuisine) = lower(value)`. Favorites: `is_favorite` as before. All conditions are added to the owner check (`user_id`), which is always there.
5. **Where the two columns come from.** `createRecipe` and `updateRecipe` copy `cuisine` and `diets` from the validated input into the columns in the same statement that writes the JSON-LD, so the columns and `recipes.data` cannot drift apart. Migration `0005_add-recipe-cuisine-and-diets.sql` adds them; there is **no backfill**, so a recipe saved before 0.0.10 has no cuisine or diets in the columns until it is edited and saved again (the library had one test recipe, which was deleted).
6. **The cuisine select** lists the user's own cuisines (`listCuisines`: one entry per spelling that differs only in case, sorted, at most 100). A cuisine from the link that no recipe uses is still shown, so the form always says what the list is filtered by. Cuisine and category are still free text; a controlled vocabulary is on the roadmap.
7. **Empty states** are three different messages: the library is empty, there are no favorites yet, and "No recipes match" (a search or filter found nothing, also within the favorites tab).
8. **Limits of this version.** No result count (it would need a second query and the list works with a "next page" probe instead), no sorting options, no equipment filter (there is no recipe equipment table yet), and no category filter.

### 8.11 Servings scaling (Implemented in 0.0.11)

1. **Where.** On the detail page, in the ingredients section: a group with "Fewer servings" and "More servings" buttons, the current number (an `<output>` that screen readers announce politely) and, once the number differs from the recipe's, a "Back to N" button. The group appears only when the recipe has a servings number (`parseServings` reads the first whole number of `recipeYield`, so `"4"`, `"4 servings"` and `"Serves 4-6"` all start at 4; 1 to 1,000). The chosen number lives only in the component's state: nothing is saved and nothing is in the URL.
2. **What it scales.** `scaleIngredientLine(line, factor, locale)` (`lib/recipes/scale-ingredient.ts`) multiplies the **leading amount** of a line and keeps the rest as written: `2`, `1.5`, `1.125` (a dot and any number of digits), `1,5` (a decimal comma with one or two digits), `1/2`, `1 1/2`, `1½`, `½`, thousands such as `1,500`, and ranges (`2-3`, `2 - 3`, `2–3`, `2 to 3`, `2 до 3`, with both ends scaled). A line that does not start with an amount (`Salt to taste`, `Juice of 2 lemons`, `щипка сол`) or whose amount is a percentage (`100% juice` and `100 % juice`, with or without a space) stays as it is, and so does a line whose first number cannot be read whole (`1,5555`, `1,2,3`: scaling half a number would give a wrong amount), and so does every line when the factor is 1. The unit may touch the number (`500g`). A small result is never shown as zero: `1/8 tsp` for a quarter of the servings is `0.031 tsp` (two significant digits), while an amount close to a positive whole number is still rounded to it (`0.97 cup` is `1 cup`). When some lines cannot be scaled (and `hasLeadingAmount` agrees with the scaler on which), a short hint says so.
3. **How the result is written.** Amounts under 10 become the nearest kitchen fraction when they are within 0.04 of one (`⅛ ¼ ⅓ ⅜ ½ ⅝ ⅔ ¾ ⅞`, for example `1 ½`), otherwise a decimal with at most 2 digits. A number that was written as a decimal stays a decimal (`1,5` becomes `4,5`, not `4 ½`). From 10 up it has at most one decimal and from 100 up it is whole (nobody weighs 187.5 g). The decimal mark follows the page language (`4,5` in Bulgarian, `4.5` in English).
4. **What it does not do.** No unit conversion (1,000 g stays grams), no amounts in the middle of a line (`1 can (14 oz)` scales the `1` only), and nutrition is not changed: it is already per serving. This is a text-level rule because ingredients are still free text. When ingredients get structured quantities and units (M4 and M5), the function is replaced by real arithmetic.

### 8.12 Kitchen: fridge, pantry and freezer (Implemented in 0.0.15)

`/kitchen` shows one place at a time (`?place=fridge`, `pantry` or `freezer`; the fridge by default). An item has a name, an optional amount and unit, an optional "use by" date and an optional dictionary ingredient. Add, change and remove are server actions (`app/[locale]/kitchen/actions.ts`). Each one checks the signed-in user, and every query is scoped by `user_id`, so another user’s item gets the same answer as a missing one.

1. **Checks** (`storage-input.ts`): the place must be one of the three; the name is required, up to 100 characters; the amount is a number above 0 and at most 1,000,000 with up to three decimals, with a point or a comma; the unit must be a key of `units.ts` (there is no conversion); the date must be a real calendar date; the picked ingredient must be a UUID. Every wrong field is reported at once, and the typed values come back.
2. **Linking** (`storage-store.ts`): an ingredient picked from the list is kept; a typed name is matched with the same matcher as recipe lines. No match, or no dictionary, saves the item unlinked, so saving never fails because of the dictionary.
3. **Expiry** (`expiry.ts`): compared as calendar days in UTC. An item is expired once its date has passed, "expires soon" from the day itself up to three days ahead (`EXPIRING_SOON_DAYS`), and otherwise shows its date. There are no notifications.
4. **Picker** (`ingredient-picker.ts`): the dictionary grouped by category (`INGREDIENT_CATEGORIES` in `seed-meta.ts`) and labeled from the starter list in the user’s language. Spellings that users add are matched, but the picker does not list them.
5. **Dictionary.** Migration 0009 adds `ingredients.category` and `is_staple`. `pnpm db:seed-ingredients` sets both for new rows and updates them for existing rows. It never changes a name, so user corrections are kept. Run it after `pnpm db:migrate`.
6. **Correction screen** (`/kitchen/corrections`, `corrections.ts`): lists the user’s recipe lines with no `ingredient_id`, newest recipe first, 50 at a time. The form carries the line's text, so a line that a recipe edit replaced or moved in the meantime is refused. The link and the spelling are saved in one transaction with the recipe row locked. Choosing an ingredient links the line (`recipe_ingredients.ingredient_id`; the recipe’s JSON-LD does not change). With "remember this spelling" ticked (the default), the line’s name is added as a `user` spelling in the recipe’s language, so the same name links on later saves, for every user, because the dictionary is shared. A spelling that another ingredient already has is not changed. The kitchen page links to the screen while lines wait. A later recipe edit keeps the link of every line whose text did not change; lines with the same text are matched one to one, in order (so removing one of two identical lines can move a link to the other).

**Known limits (0.0.15).** Barcode scanning followed in 0.0.17 (section 8.14). Equipment followed in 0.0.16 (section 8.13). No expiry notifications. Staples are stored but not used until the dinner search (M7). A spelling one user teaches affects every user, so a wrong one can mislabel an ingredient for others; there is no review step yet.

**Code:** `lib/kitchen/` (`storage-input`, `storage-store`, `storage-save`, `storage-view`, `storage-form-state`, `storage-form-values`, `storage-locations`, `expiry`, `ingredient-picker`, `corrections`, `correction-save`, `correction-form-state`, `kitchen-query`), `lib/ingredients/seed-meta.ts`, `components/kitchen/`, `app/[locale]/kitchen/`.

### 8.13 Equipment (Implemented in 0.0.16)

1. **The user's list.** The Equipment tab (`/kitchen?place=equipment`) has the standard items as checkboxes, saved together, and the user's own items (up to 50 names of 50 characters; a name is not added twice in another letter case). The server actions check the signed-in user, and every query is scoped by `user_id`.
2. **A recipe's equipment** is chosen in the recipe form (standard items only), shown on the recipe page, stored as `tool` in the JSON-LD and copied to `recipes.equipment`. The library filter shows the recipes that use the chosen item.
3. **Import.** `tool` (text or `HowToTool`) and the steps are read by `detectEquipment` (`lib/equipment/detect.ts`), which looks for appliance words in English and Bulgarian. It is a guess that the user can change in the form. A Dutch oven is not an oven.
4. **Older recipes.** `pnpm db:backfill-equipment` (after `pnpm db:migrate`; `-- --dry` only counts) fills recipes with no equipment from their steps. Run it once: a recipe whose equipment the user cleared would be filled again on a second run. A recipe saved while the script runs is left as that save wrote it, also when the save changed nothing.

The user's own list is not used for filtering yet: hiding or flagging recipes that need missing equipment belongs to the dinner search (M7).

### 8.14 Barcode scanning (Implemented in 0.0.17)

1. **Reading the code.** "Scan barcode" on the fridge, pantry or freezer tab opens the camera or takes a typed number (EAN-8, UPC-A or EAN-13, with a valid check digit). The camera is read in the browser by `barcode-detector` (ZXing as WebAssembly), loaded only when the camera opens. The picture never leaves the device. The `.wasm` file is served by the app: `scripts/copy-zxing-wasm.mjs` copies it to `public/` before `dev` and `build`, and the proxy matcher skips it.
2. **Lookup.** A server action, for the signed-in user only, checks in this order: what this user saved for the barcode (`user_barcode_items`), a product fetched before (`barcode_products`, shared, public data), then Open Food Facts (`GET /api/v3.6/product/{barcode}`, 8 second timeout, no redirects, answers up to 64 KB, at most 15 product reads a minute per IP address). The `User-Agent` carries `OPENFOODFACTS_CONTACT_EMAIL`.
3. **The form.** The usual item form opens with the name (in the user's language when the product has it), the amount in g or ml, and the dictionary ingredient matched from the name or the categories. A product that is not found gives an empty form. The data is credited to Open Food Facts (Open Database License).
4. **Remembering.** Adding a scanned item keeps its name, amount, unit and picked ingredient for that user and barcode, so the next scan fills them in. Editing the item later does not change this.

Migration `drizzle/0012_add-barcodes.sql` adds both tables.

**Known limits.** UPC-E (the short American code) is not read. A cached product is not fetched again. A phone allows the camera only over HTTPS (`localhost` also works).

### 8.15 Profile (Implemented in 0.0.18)

`/profile` (signed-in users only) is one form with one **Save** button, and every field is optional. The choices and limits are in `lib/profile/options.ts`: the schema.org diets plus pescatarian, dairy-free and low carb; the 14 EU allergens; ten cooking methods; spice and skill levels. Ingredients come from the dictionary.

- **Validation** (`profile-input.ts`): Zod. An ingredient cannot be both liked and disliked or excluded, a method cannot be both preferred and avoided, and the preparation time cannot exceed the total time. Nothing is saved while a field is refused. A file sent in place of text is refused, and ingredient ids are compared without regard to letter case.
- **Load failure** (`app/[locale]/profile/error.tsx`): a translated message with a retry button.
- **Saving** (`profile-store.ts`): the profile and `users.locale` are written in one transaction, scoped by the signed-in user's id. A changed language opens the page in that language.
- **Privacy:** allergies and diets can reveal health or belief. Only the user sees them, they are never logged, and they are deleted with the account.

**Known limits.** Nothing uses the preferences yet: the dinner search (M7) applies them. Recipe amounts are not converted to the unit system. Pescatarian, dairy-free and low carb have no matching recipe diet, so M7 has to judge them from the ingredients. The saved language is not applied when signing in on another device.

## 9. External services

| Service                   | Purpose                         | Notes                                                                                             |
| ------------------------- | ------------------------------- | ------------------------------------------------------------------------------------------------- |
| Clerk                     | Authentication                  | 50,000 monthly retained users free _(unverified)_; MFA and branding removal are paid              |
| Neon                      | Postgres                        | Free tier with scale to zero and branching; limits _(unverified)_                                 |
| Cloudinary                | Images                          | Free plan, 25 shared credits a month, 10 MB per image (checked 2026-12-04)                        |
| TheMealDB                 | Free recipes                    | Free test key; the free tier filters by one ingredient only                                       |
| Spoonacular               | Recipes by ingredients, parsing | Small free quota (about 50 points per day, _unverified_); terms limit how long data may be cached |
| Edamam Nutrition Analysis | Nutrition                       | Free developer tier; attribution required                                                         |
| USDA FoodData Central     | Nutrition (alternative)         | Free with an API key                                                                              |
| Open Food Facts           | Barcode lookup                  | Free, open data (ODbL); no key; 15 product reads a minute per IP address                          |
| Azure Translator          | Machine translation             | Free monthly characters _(unverified)_                                                            |
| Vercel                    | Hosting                         | Hobby plan is for non-commercial use only                                                         |

Rejected: Edamam Meal Planner (meal planning is out of scope) and Edamam Recipe Search (mostly links to the original site without full instructions).

**Licensing:** the app is private, which is acceptable for these terms. Re-check Spoonacular and Edamam terms before opening the app to the public.

**Quota protection:** responses are cached in `api_cache`, searches prefer the user's own library and TheMealDB, usage is logged, and every provider call has a timeout and clear error handling.

## 10. Internationalization (Implemented in 0.0.5)

- `next-intl` 4 with locales `en` (default, shown as "English (US)" in meaning) and `bg`. The short codes are used in URLs and code; the full tags (`en-US`, `bg-BG`) are only needed where a formatter asks for one.
- **Routing:** URLs are always prefixed (`/en/recipes`, `/bg/recipes`). [`proxy.ts`](../proxy.ts) (the Next.js 16 name for `middleware.ts`) redirects an unprefixed path to a locale. Order of detection: the prefix in the path, then a cookie that remembers the last choice, then the browser's `Accept-Language` header, then English.
- **Files:** `i18n/routing.ts` (locales and default), `i18n/navigation.ts` (locale-aware `Link`, `usePathname`, `useRouter`; use these instead of the `next/link` and `next/navigation` originals so links keep the prefix), `i18n/request.ts` (loads the messages for the current locale), `global.d.ts` (types translation keys and locale codes from `messages/en.json`).
- **Locale in the app:** every route is under `app/[locale]/`, and `app/[locale]/layout.tsx` is the root layout (sets `<html lang>`, loads the fonts, wraps the app in `NextIntlClientProvider`). The locale is read with `next/root-params`, so `setRequestLocale` is not needed. `cacheComponents` requires `generateStaticParams`, so both locales are prerendered.
- **Language switcher:** `LanguageSwitcher` in the header is a dropdown that names each language in itself (English, Български) and keeps the current page when switching.
- **Page titles** are translated with `getPageMetadata` in `lib/page-metadata.ts`; the site name is added by the layout's title template.
- UI strings are in `messages/en.json` and `messages/bg.json` with identical keys grouped by feature (`Nav`, `Home`, `Pages`, ...). Rich text such as the highlighted word in the hero uses tags (`<highlight>dinner</highlight>`). ICU syntax handles plurals (Bulgarian plural rules differ from English). No hardcoded user-facing strings, including `alt` and `aria-label`.
- A test (`messages/messages.test.ts`) fails if the two message files have different keys or different tags and placeholders.
- **Tests** render components with `renderWithIntl` (`__tests__/render-with-intl.tsx`), which wraps them in the provider with the real messages. `vitest.config.mts` inlines `next-intl` so `vi.mock('next/navigation')` reaches its navigation helpers.
- **Spell check:** the VS Code spell checker uses the Bulgarian dictionary (`@cspell/dict-bg-bg`, dev dependency) for Bulgarian text.
- **Bulgarian wording** is drafted by the assistant and reviewed by the project owner.
- Dates, numbers and units are formatted for the locale; the profile's unit system (metric or imperial) controls recipe quantities.
- Recipe content is not part of the UI messages; see [8.5](#85-translation).
- **Recipe page: content language vs. page language (0.0.13).** Headings, labels and buttons follow the page language. Everything that belongs to the recipe follows `recipes.language`: the units after a number ("30 min", "250 kcal", "12.5 g", "8 servings"), the decimal mark of scaled amounts, and the `lang` attribute on the title, description, keywords, ingredient list and steps (screen readers and hyphenation). `lib/recipes/recipe-translator.ts` builds a translator for the recipe's language from the same message files (`createTranslator`); the servings stepper, a client component, gets the raw servings message and the language as props. An English recipe on a Bulgarian page is therefore no longer half translated; translating the recipe text itself is M9 (8.5).
- Details: [.github/instructions/i18n.instructions.md](../.github/instructions/i18n.instructions.md).

## 11. UI and design system (Implemented in M1; help center Planned)

- shadcn/ui (style `radix-nova`, Radix primitives, Lucide icons) is configured in `components.json`. Generated components live in `components/ui/` and are never hand-edited; feature components compose them. Installed so far: `button`, `card`, `dropdown-menu`, `sheet`. Borrowed blocks from third-party shadcn libraries are restyled to the app theme and have their strings moved to i18n.
- `cn()` in `lib/utils.ts` comes from the `cn` package (published by the shadcn maintainers) instead of `clsx` + `tailwind-merge`.
- **Palette: Fresh Basil.** All colors are CSS variables in `app/globals.css` (oklch), defined for `:root` (light) and `.dark`, and mapped to Tailwind with `@theme inline`. Use tokens such as `bg-primary`, `text-muted-foreground` and `text-highlight`; never raw hex colors in components.

  | Token                 | Light     | Dark      | Use                                               |
  | --------------------- | --------- | --------- | ------------------------------------------------- |
  | `primary`             | `#2F7D32` | `#5FBF63` | Herb green: main buttons, active navigation, logo |
  | `highlight`           | `#CF3F18` | `#FF7A57` | Tomato: emphasis (our own token; see below)       |
  | `background`          | `#FBF8F1` | `#0F1A12` | Page                                              |
  | `secondary` / `muted` | `#E4EBDD` | `#1B2B20` | Soft surfaces                                     |
  | `foreground`          | `#1F2A1F` | `#EAF2E6` | Text                                              |

  shadcn's `accent` is only the subtle hover background, so the tomato accent is a separate `highlight` / `highlight-foreground` token. Button and text pairs were checked for WCAG AA contrast (at least 4.5:1); recheck when adding a color pair.

- **Fonts:** Rubik for headings (`font-heading`, applied to `h1` to `h4`) and Nunito Sans for body text (`font-sans`). Both load the `latin` and `cyrillic` subsets, which Bulgarian needs.
- **Dark mode:** `next-themes` toggles a `dark` class on `<html>` (default: system). `ThemeToggle` renders both icons and lets CSS show one, so server and client HTML match.
- **App shell:** `SiteHeader` (logo, main navigation, language switcher, theme toggle, sign-in controls, a slide-in `MobileNav` below `md`), `SiteFooter`, a skip-to-content link, and a single `<main id="main-content">` in the root layout. Navigation links (Home, Recipes, My Kitchen, Friends, Help) mark the current page with `aria-current`. `NavLinks` reads the path with `usePathname`, so it sits inside a `Suspense` boundary (with `cacheComponents` on, `usePathname` can suspend on routes with dynamic params).
- **Pages:** the home page (hero with the "What can I have for dinner?" action, three feature cards) placeholder pages for `/kitchen`, `/friends`, `/help` and `/dinner` built from `PlaceholderPage` and `ComingSoon`, and the real recipe pages (`/recipes`, `/recipes/new`, `/recipes/[id]`, section 8.8). Sign-in and sign-up pages come with Clerk (section 7.1).
- Mobile first, WCAG 2.1 AA, rounded shapes (`--radius: 0.875rem`), food photography first (photos arrive with recipes in M3; gradient blocks stand in until then).
- The help center is a content area with its own layout (sidebar, search, guides) built in milestone M10.
- Component rules: [.github/instructions/components.instructions.md](../.github/instructions/components.instructions.md).

## 12. Security

Summary of the rules in [security.instructions.md](../.github/instructions/security.instructions.md):

- Authentication and ownership are checked in every user-facing handler; shared access is read-only. Webhook handlers have no user session and are authenticated by signature verification instead.
- All external input (forms, actions, third-party responses, imported JSON-LD) is validated with Zod.
- URL importer protections (Implemented in 0.0.12, `lib/net/`): `http` and `https` only on ports 80 and 443, no credentials in the address; the host name is resolved by the app and refused when **any** answer is private, loopback, link-local, cloud-metadata, carrier-grade NAT, multicast, reserved or documentation (IPv4 and IPv6, including IPv4 hidden in `::ffff:`, NAT64, 6to4 and Teredo addresses; an IPv6 address that holds an IPv4 address (`::ffff:` and the well-known NAT64 prefix `64:ff9b::/96`) is judged by that IPv4 address and passes when it is public; every other IPv6 address must be inside `2000::/3`, where public addresses are assigned, minus its documentation and protocol ranges, so the local-use NAT64 prefix `64:ff9b:1::/48` and unallocated space are refused); the connection is pinned to a checked address, so DNS rebinding cannot swap it; redirects are followed by hand (at most 5) and every hop is checked again; the body is limited in size after decompression and the call to 10 seconds; only named content types are accepted; the app sends a clear `User-Agent` (`WhatIsForDinnerBot/1.0 ...`), no cookies. Photos from a page must be JPEG, PNG or WebP by their first bytes. Imported text is plain text only.
- No `dangerouslySetInnerHTML` with imported or user content; sanitize if rich text is ever needed.
- Secrets only in server environment variables; only `NEXT_PUBLIC_*` reaches the browser.
- Webhook signatures are verified before processing.
- Parameterized queries only (through Drizzle).
- No logging of tokens, passwords or personal data; `pnpm audit` before releases.

## 13. Performance and quotas

- Server Components and streaming (`loading.tsx`) for fast first paint; `next/image` for responsive images.
- Neon scales to zero, so the first request after idle time is slower. Use the pooled connection string and the WebSocket `Pool` driver, which supports transactions. (Neon's HTTP driver does not support interactive transactions.) The pool has an `error` listener (`lib/db/index.ts`): a dropped idle connection is logged generically instead of ending the process.
- Paginate every list; no unbounded queries or tables.
- Cache third-party results (`api_cache`), translations (`recipe_translations`) and nutrition with the recipe.

## 14. Deployment and operations (Planned)

- **Hosting:** Vercel Hobby for the app, Neon for Postgres, Cloudinary for images.
- **Branches and review:** work on feature branches, review with CodeRabbit, merge to `main`.
- **Release:** after a merge, the changelog version and `package.json` are stepped up together and the commit gets an annotated tag `vx.y.z`; the branch and tag are pushed together explicitly.
- **Migrations:** generated with `drizzle-kit generate`, committed, and applied before deploying code that needs them. Neon branches can be used to test migrations without touching real data.
- **CI:** **Open.** A GitHub Actions workflow running `pnpm typecheck`, `pnpm lint` and `pnpm test:run` on every pull request is recommended.
- **Monitoring:** Vercel logs at first; free-tier usage dashboards for each provider.

## 15. Open decisions

| Decision                         | Options                                           | Needed by                       |
| -------------------------------- | ------------------------------------------------- | ------------------------------- |
| Visual identity (palette, fonts) | Decided: Fresh Basil, Rubik + Nunito Sans         | Done (M1)                       |
| Ingredient parsing               | Decided: own rules and two dictionaries (0.0.13)  | Done (0.0.13)                   |
| Nutrition source                 | Edamam or USDA FoodData Central                   | M9                              |
| Translation provider             | Azure first; compare Bulgarian quality with DeepL | M9                              |
| End-to-end tests                 | Playwright (likely)                               | When the first full flow exists |
| CI                               | GitHub Actions on pull requests                   | M2                              |
| How friends find each other      | Email only, or also a username                    | M8                              |
| Barcode scanning in v1           | Implemented in 0.0.17                             | M5                              |
| Public help center               | Public and signed-in, or signed-in only           | M10                             |

## 16. Related documents

- [Development_plan.md](Development_plan.md) — scope, milestones, risks
- [Roadmap.md](Roadmap.md) — ideas beyond version 1
- [CHANGELOG.md](CHANGELOG.md) — release history
- [AGENTS.md](../AGENTS.md) — rules for AI agents working in this repository
