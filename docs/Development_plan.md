# Development Plan

Status: **draft for review.** Technical details (architecture, data model, APIs) belong in [Technical_documentation.md](Technical_documentation.md). Ideas beyond version 1 live in [Roadmap.md](Roadmap.md).

**How to read the checkboxes.** Every planned item has a checkbox. `- [ ]` means planned or in progress, and `- [x]` means implemented. A box is ticked in the same change that implements the feature, never earlier. Section 2 lists _what_ version 1 contains (each item is tagged with its milestone, for example `(M3)`), and section 4 lists _when_ each piece is built. Tick an item in both places.

## 1. Vision

**whatisfordinner** is a personal recipe app for friends and family. Each person has their own kitchen, fridge, pantry and recipe library, and can ask one question: **"What can I have for dinner?"** The app answers from the user's own recipes and from free online recipe sources, based on what they have, what they like and how much time they have.

### Principles

- **Free only.** Every service is open source or has a good free tier. No paid services.
- **Private by default.** Everyone sees only their own data, plus recipes friends have shared with them.
- **Bilingual.** English (US) and Bulgarian, for both the interface and recipe content.
- **Tested.** Every feature ships with tests (Vitest, 80% coverage).
- **Standards-based.** Recipes use the schema.org `Recipe` format so they stay compatible with recipe websites and other tools.
- **American English** in all code, documents and text.

## 2. Version 1 scope

### 2.1 Accounts and profile

- [ ] Sign up and sign in with email and password, a magic link or code, and social login (Clerk). (M2; email, password, code and link are done in v0.0.6, social login is not enabled for now, so this stays open)
- [x] **Profile**, with every field optional. (M6, v0.0.18; the unit system is saved, amounts are not converted yet)
  - [x] Diet: vegetarian, vegan, pescatarian, halal, kosher, gluten-free, dairy-free, low-carb and similar.
  - [x] Allergies and intolerances.
  - [x] Disliked ingredients, and ingredients that must never appear.
  - [x] Liked ingredients and cuisines.
  - [x] Cooking methods to avoid (for example, no fried food) and preferred methods.
  - [x] Spice level.
  - [x] Maximum prep time and maximum total time (for example, 45 minutes or less).
  - [x] Cooking skill level.
  - [x] Household size and default servings.
  - [x] Calorie and macro goals (optional).
  - [x] Unit system (metric or imperial) and interface language.
- [ ] Profile preferences filter recipe suggestions. Any filter can be switched off for a single search. (M7)

### 2.2 My kitchen

- [x] **Equipment:** oven, stove, grill or barbecue, air fryer, microwave, mixer, food processor, blender, slow cooker, pressure cooker and more, plus custom items. (M5; v0.0.16)
- [x] **Fridge** and **pantry** (and optionally freezer): items with an optional quantity, unit and expiry date. (M5; v0.0.15)
  - [x] Add items by typing. (v0.0.15)
  - [x] Add items by picking from a categorized ingredient list. (v0.0.15)
  - [x] Add items by scanning a barcode with Open Food Facts (0.0.17).
- [ ] Recipes that need equipment the user does not have are hidden or flagged. (M7)

### 2.3 Recipe library

- [ ] **Save** recipes found online into the user's own library, so they can be viewed again without searching. (M7)
- [x] **Add by URL:** the server reads the page's schema.org JSON-LD and imports the recipe, including a local copy of the main image. (M4; v0.0.12)
  - [x] Duplicate URLs are detected. (v0.0.12)
  - [x] When a site blocks the server, the user can paste the page HTML instead. (v0.0.12)
  - [x] Pages that mark up the recipe inline (RDFa, microdata) are read when there is no JSON-LD. (v0.0.14)
- [x] **Add manually:** a form covering all fields of the schema.org `Recipe` type, with sensible grouping so it is not overwhelming (basics, ingredients, steps, times, nutrition, media). (M3; the add and edit forms are done in v0.0.8 and v0.0.9; the photo in v0.0.11)
- [x] Favorites, search, and filters (time, diet, cuisine, ingredients). (M3; favorites and the favorites filter in v0.0.9, search by name and ingredient and the time, diet and cuisine filters in v0.0.10)
- [x] Equipment filter in the library. (M5; v0.0.16)
- [x] Each recipe lists the equipment it needs: chosen in the form, read from imported pages, and filled in once for older recipes. (M5; v0.0.16)
- [x] A rich recipe page: large photo, ingredient list with servings scaling, numbered steps, times, nutrition, and source link. Video is a later feature. (M3; v0.0.11 added the photo and the scaling)
- [ ] Nutrition for each recipe (imported, or calculated from ingredients). (M9)

### 2.4 "What can I have for dinner?"

- [ ] The user picks the source of ingredients: **fridge and pantry**, **a custom list**, or both. (M7)
- [ ] The app searches the user's own library and online sources and ranks recipes by how many ingredients the user already has and which ones are missing. (M7)
- [ ] Filters from the profile apply (diet, dislikes, time, equipment). The user can change them per search. (M7)
- [ ] Results show "you have 8 of 10 ingredients" with the missing items listed, and recipes can be saved to the library with one click. (M7)

### 2.5 Languages

- [x] Interface in English (US) and Bulgarian, switchable at any time. (M2)
- [ ] Recipe content can be machine-translated on demand and cached. The original text is always kept, translated text is labeled, and the user can edit it. (M9)

### 2.6 Friends and sharing

- [ ] Send a friend request by email or username; the recipient **accepts or rejects** it. (M8)
- [ ] Share a recipe with a friend. The friend sees it read-only. (M8)
- [ ] When a friend wants to change a shared recipe, the app creates **their own copy** ("copy on edit"). The original is never changed. A copy shows "Based on [friend name]'s recipe". (M8)
- [ ] A snapshot is taken at the moment of sharing, so a share survives if the original is later deleted. (M8)

### 2.7 Help section

An in-app help center (a page inside the signed-in app, and a public version for visitors) that explains each feature and how to use it. (M10)

- [ ] Getting started tour, and a short "first five minutes" checklist.
- [ ] One guide per feature: profile, kitchen, adding recipes (URL, manual), "What can I have for dinner?", friends and sharing, languages.
- [ ] Searchable, with a sidebar of topics, step-by-step guides with screenshots or short illustrations, tips and callouts, and an FAQ.
- [ ] Available in both languages.
- [ ] Designed with the same creativity as the rest of the app. Exact layout to be agreed when we reach the design step.

### 2.8 Out of scope for version 1

- Meal planning over weeks or months.
- Recipe videos (embedding is planned for later).
- Native mobile apps (the site must work well on phones).
- Any paid service.

See [Roadmap.md](Roadmap.md) for later ideas.

## 3. Design direction

The look should feel warm, friendly and appetizing, not like an admin dashboard.

### What we learned from similar sites

- **whatsfordinner.com** (a recipe site; I read its homepage structure, not its colors): a clear promise ("find tonight's dinner in 3 clicks"), a quiz-style entry point for people who cannot decide, image-led recipe cards, several ways to browse (cuisine, course, ingredient, occasion, collections), and filters stored in the URL so results can be shared. Weaknesses to avoid: a very large menu (about 80 links) and features hidden behind sign-up.
- **Pantry-based apps** (SuperCook, Pantry: Recipe Manager, Whiskit, Half Lemons): show "you have X of Y ingredients", categorized ingredient pickers, and expiry reminders. These are the patterns our "What can I have for dinner?" should follow.

### Proposed design principles (to be confirmed)

- **Food photography first:** large images, image-led cards.
- **A bold, warm color palette:** **Fresh Basil** (herb green primary, tomato accent, cream background), plus dark mode. Decided in M1; the values are in [Technical_documentation.md](Technical_documentation.md#11-ui-and-design-system-implemented-in-m1-help-center-planned).
- **Fonts:** Rubik for headings and Nunito Sans for body text, both with Cyrillic support for Bulgarian.
- **Rounded shapes, generous spacing, friendly illustrations** for empty states and the help center.
- **One primary action per screen.** The home screen leads with the "What can I have for dinner?" action.
- **Mobile first.** The kitchen is a phone-in-hand place.
- **Accessible:** WCAG 2.1 AA contrast, keyboard use, labels, alt text.
- **Components:** shadcn/ui as the base, with blocks borrowed from third-party shadcn libraries where useful (restyled to our theme).

The palette and fonts were compared on a temporary preview in milestone M1 and approved before building screens.

## 4. Milestones

Each milestone is small enough to review and merge on its own. After a merge, the version in [CHANGELOG.md](CHANGELOG.md) and `package.json` is stepped up. A milestone is done when all of its boxes are ticked.

### M0: Setup and documentation (done, v0.0.2)

- [x] Project skeleton
- [x] Tests (Vitest, React Testing Library)
- [x] Husky, lint-staged and commitlint
- [x] Agent instructions
- [x] Documentation (development plan, technical documentation, changelog)

### M1: Design system and app shell (done, v0.0.3)

- [x] Color palette and fonts
- [x] shadcn/ui installed
- [x] Theme and dark mode
- [x] Layout: navigation, header, footer
- [x] Home page and placeholder pages

### M2: Foundation: i18n, auth and database (in progress, split over v0.0.5 to v0.0.7)

- [x] `next-intl` (English and Bulgarian) and a language switcher in the header (v0.0.5)
- [x] Clerk sign-up and sign-in, with the sign-in control in the header (v0.0.6)
- [x] Neon + Drizzle connection and the first migration (v0.0.7)
- [x] Users table synced with Clerk (signed webhook) (v0.0.7: handler, tombstones and fallback sync are built and unit tested; the endpoint is registered in Clerk after the first deploy, and since v0.0.8 the recipe pages and the add-recipe action create the row through the fallback)
- [x] `.env.example` (Clerk keys in v0.0.6, database and webhook variables in v0.0.7)
- [x] Bulgarian spell-check dictionary (`@cspell/dict-bg-bg`) installed and configured (v0.0.5)

### M3: Recipe library (manual) (done: v0.0.8, v0.0.9, v0.0.10 and v0.0.11)

- [x] Wire the first-sign-in fallback (`getOrCreateCurrentUser()`) into the first handler or page that needs the signed-in user's `users` row (v0.0.8: `requireCurrentUser()` in the recipe pages and the add-recipe action)
- [x] Recipes and ingredients tables (v0.0.8: ingredients as free text; the dictionary columns come with M5 and M7)
- [x] Manual add and edit form (schema.org `Recipe`) (v0.0.8: the add form; v0.0.9: the edit form and the extra fields, which are description, category, cuisine, keywords, diets, nutrition and the source link; images come with the Cloudinary item below)
- [x] List and detail pages (v0.0.8; the photo and the servings scaling in v0.0.11)
- [x] Favorites (v0.0.9: `is_favorite`, the heart on cards and the detail page, the favorites-only filter)
- [x] Delete a recipe, with a confirmation dialog (v0.0.9)
- [x] Search the library by name and ingredient, and filter by time, diet and cuisine (v0.0.10: `cuisine` and `diets` columns, all state in the URL)
- [x] Cloudinary image upload (v0.0.11: one photo per recipe, shrunk in the browser, checked and uploaded by the server, shown through Cloudinary's resizing)
- [x] Servings scaling on the detail page (v0.0.11: the leading amount of each ingredient line)

### M4: URL importer

- [x] Server-side import from JSON-LD with SSRF protection (v0.0.12: `/recipes/import`, `safeFetch`, `ip-guard`, the recipe is saved straight away and opened for editing)
- [x] Image copy (v0.0.12: downloaded safely, checked by its first bytes, shrunk to 1,600 px by Cloudinary; the recipe is imported without it when the copy fails)
- [x] Duplicate detection (v0.0.12: normalized link in `recipes.source_url`)
- [x] "Paste page HTML" fallback (v0.0.12)
- [x] Reading RDFa and microdata as a second source after JSON-LD (v0.0.14: `extract-markup-recipe`, `html-tree`; no new dependency)

### M5: Kitchen

- [x] Ingredient parsing (moved here from M4: own rules plus a unit dictionary and an ingredient dictionary; v0.0.13)
- [x] Equipment: the user's list, each recipe's equipment and the library filter (v0.0.16)
- [x] Fridge, pantry and freezer (items, quantities, expiry; v0.0.15)
- [x] Canonical ingredient dictionary in English and Bulgarian (v0.0.13: the seed list and the tables; the correction screen comes with the pantry)
- [x] Correction screen for recipe lines the dictionary could not link, with an option to remember the spelling for everyone (v0.0.15)
- [x] Barcode scanning: fill the item form from Open Food Facts (v0.0.17)

### M6: Profile

- [x] All optional profile fields and preferences (v0.0.18)

### M7: "What can I have for dinner?"

- [ ] Preferences used as filters (moved from M6: the dinner search applies them)

- [ ] Matching over the user's library
- [ ] Online sources (TheMealDB, Spoonacular) with caching
- [ ] Ranking
- [ ] Missing-ingredient display
- [ ] Save to library

### M8: Friends and sharing

- [ ] Friend requests (accept or reject)
- [ ] Sharing
- [ ] Snapshots
- [ ] Copy on edit

### M9: Translation and nutrition

- [ ] Machine translation of recipes with caching
- [ ] Nutrition calculation
- [ ] Attribution

### M10: Help center

- [ ] Searchable help pages in both languages
- [ ] Getting-started tour

### M11: Polish and release v1

- [ ] Accessibility pass
- [ ] Performance
- [ ] Error pages
- [ ] Security review
- [ ] Final documentation
- [ ] Tag `v1.0.0`

Order can change. M10 (help) can move earlier if useful, and the profile (M6) may be split so the filters most needed by M7 come first.

## 5. Definition of done (every milestone)

- `pnpm typecheck`, `pnpm lint` and `pnpm test:run` pass; coverage stays at 80% or more.
- Interface strings exist in both English (US) and Bulgarian.
- Authentication and ownership are checked on every **user-facing** server action and route handler. Webhook handlers (for example, Clerk) have no user session; they verify the provider's signature before processing instead.
- New environment variables are in `.env.example`.
- [CHANGELOG.md](CHANGELOG.md) is updated, and [Technical_documentation.md](Technical_documentation.md) is updated if behavior or architecture changed.
- The design is responsive and accessible.
- The checkboxes for the finished work are ticked in sections 2 and 4 of this plan.

## 6. Risks and mitigations

| Risk                                                                                  | Mitigation                                                                                                       |
| ------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Free-tier limits (Spoonacular, Edamam, translation, Neon, Cloudinary)                 | Cache aggressively, prefer the user's own library and TheMealDB, monitor usage, keep providers behind interfaces |
| Recipe sites block server requests (for example Cloudflare)                           | "Paste page HTML" fallback; later, a bookmarklet                                                                 |
| Spoonacular and Edamam terms limit storage and require attribution                    | Fine for a private app; re-check before opening the app to the public                                            |
| Ingredient matching is hard ("chicken breast" vs "chicken", plurals, Bulgarian names) | Canonical ingredient dictionary with synonyms, tests with real-world examples                                    |
| Machine translation quality                                                           | Show a "machine translated" label, allow edits, compare providers on real recipes                                |
| Imported pages are untrusted (XSS, SSRF)                                              | Zod validation, sanitization, URL restrictions (see the security instructions)                                   |
| Free hosting limits (Vercel Hobby is non-commercial)                                  | Acceptable for a private friends-and-family app; revisit if it grows                                             |

## 7. Open decisions

- Translation provider: Azure Translator first; compare Bulgarian quality with DeepL on real recipes (M9).
- Nutrition source: Edamam (needs attribution, limited free tier) or USDA FoodData Central (free, more work) (M9).
- Ingredient parsing: decided in the design talk for v0.0.12, own rules plus two dictionaries (units and ingredients) instead of an npm library or the Spoonacular endpoint (M5, built in v0.0.13). Still open: the correction screen for unmatched names, which arrives with the pantry.
- How friends find each other: email only, or also a username (M8).
- Barcode scanning (M5): in v1. Implemented in 0.0.17.

## 8. Decisions already made

| Area           | Decision                                          |
| -------------- | ------------------------------------------------- |
| Framework      | Next.js 16, React 19, TypeScript, Tailwind CSS v4 |
| UI library     | shadcn/ui                                         |
| Visual design  | Fresh Basil palette, Rubik + Nunito Sans fonts    |
| Authentication | Clerk                                             |
| Database       | Postgres on Neon, Drizzle ORM                     |
| Images         | Cloudinary                                        |
| Languages      | English (US) and Bulgarian, `next-intl`           |
| Recipe format  | schema.org `Recipe` (JSON-LD)                     |
| Sharing        | Copy on edit, snapshot at share time              |
| Testing        | Vitest and React Testing Library, 80% coverage    |
| Hosting        | Vercel (Hobby)                                    |
| Folder layout  | No `src/` folder                                  |
