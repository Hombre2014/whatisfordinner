# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.0.18] - 2026-12-29

### Added in 0.0.18

- **Profile page** (`/profile`): diets, allergies, ingredients you like, dislike or never want, cuisines, cooking methods, spice level, time limits, skill, household size, servings, nutrition goals, unit system and language. Every field is optional.
- Migration 0013 adds the `profiles` table; run `pnpm db:migrate`.

### Changed in 0.0.18

- "Preferences used as filters" moved from M6 to M7: the preferences are saved now, and the dinner search will apply them.

### Fixed in 0.0.18

- Ticks in a refused profile group are marked invalid and linked to the error
  text, so screen readers announce it on each one.
- The profile fields are locked while saving, so an edit made during the save
  is no longer discarded.
- An unsupported profile language is refused instead of being replaced with
  the page language and saved.
- A file sent in place of a profile field is refused instead of being read as
  empty, which cleared the stored value.
- Ingredient ids that differ only in letter case count as one ingredient, so
  they can no longer be both liked and excluded.
- A profile that cannot be read shows a translated message with a retry button.

## [0.0.17] - 2026-12-28

### Added in 0.0.17

- **Barcode scanning in My Kitchen.** Scan a product with the camera or type its number; the item form opens filled in from Open Food Facts. What you save is remembered for your next scan of that product.
- Migration 0012 adds the `barcode_products` and `user_barcode_items` tables; run `pnpm db:migrate`. Set `OPENFOODFACTS_CONTACT_EMAIL` in `.env.local`.
- New library `barcode-detector`. Its WebAssembly is served by the app, not by a CDN.

### Changed in 0.0.17

- `pnpm-workspace.yaml` lists the build scripts of `@parcel/watcher`, `@swc/core` and `esbuild` as not run, which pnpm now requires to be stated.

### Fixed in 0.0.17

- A barcode typed while the camera is on now stops the camera, and only one
  lookup runs at a time, so one product's fields cannot be saved with
  another's barcode.
- An answer that arrives after the scanner is canceled is ignored, so it no
  longer reopens the item form.
- The Open Food Facts lookup refuses redirects and answers over 64 KB. The
  size-limited reader is now shared with the Cloudinary client.
- When the barcode reader cannot be loaded, the camera stops and says so,
  instead of staying on without reading anything.
- A product fetched from Open Food Facts is no longer lost when caching it
  fails.

## [0.0.16] - 2026-12-27

### Added in 0.0.16

- **Equipment tab in My Kitchen.** Tick what you have from a standard list of appliances and add your own items.
- **Equipment of a recipe.** Choose it in the recipe form; it is shown on the recipe page and stored as the schema.org `tool` field. The library can be filtered by one item.
- **Imported recipes** get their equipment from the page's `tool` field and from the words in the steps, in English and Bulgarian.
- **`pnpm db:backfill-equipment`** fills the equipment of recipes saved earlier from their steps. Migration 0010 adds the `user_equipment` table and the `recipes.equipment` column; run `pnpm db:migrate` first.

### Fixed in 0.0.16

- A failed save on the Equipment tab keeps the ticked items, so they can be saved again.
- The `user_equipment` table has an `updated_at` column (migration 0011), like the other tables.
- The equipment backfill no longer overwrites a recipe that is saved while it runs.
- A test now checks that saving the standard equipment keeps the user's own items.
- Two additions of your own equipment at the same moment can no longer pass the limit of 50 or add one name twice.
- A page with an empty or unnamed entry in its `tool` field can be imported again instead of failing.
- Tests now check that changing or removing a recipe's equipment updates both the column and the JSON-LD.
- The equipment backfill also skips a recipe that was saved meanwhile without any change.
- Two saves of the standard equipment at the same moment no longer leave a mix of both.
- Bulgarian "въздушния фритюрник" is read as an air fryer, not a deep fryer.
- Encoded text such as `food&nbsp;processor` in a page's `tool` field is decoded before equipment is detected.
- Added the missing tests of the equipment checkboxes in the recipe form.

## [0.0.15] - 2026-12-26

### Added in 0.0.15

- **My kitchen: fridge, pantry and freezer.** Each item has a name, an optional amount and unit, an optional "use by" date and, when it matches the dictionary, a link to the ingredient. The kitchen shows the items expiring first, marks the ones expired or expiring within three days, and lets the user add by typing or by picking from the ingredient list, grouped by category.
- **Correction screen** (`/kitchen/corrections`). Recipe lines the dictionary could not link are listed; the user picks the ingredient, and can ask the app to remember the spelling for everyone.
- **Ingredient categories and staples.** The dictionary has a category and a staple flag for each starter ingredient. Migration 0009 adds the columns and the `storage_items` table.

### Fixed in 0.0.15

- A correction is refused when the recipe line changed after the form was shown, and the link and the remembered spelling are saved together or not at all.
- A kitchen form with an identifier that is not text is refused instead of adding a new item.
- The ingredient picker's error message is now linked to the picker, so screen readers announce it.
- The whole correction form is validated with one schema, so a malformed recipe id is reported as invalid instead of as a missing line.
- Editing a recipe keeps the ingredient link of every line whose text did not change, including links made on the correction screen without remembering the spelling.
- Recipe lines with the same text each keep their own ingredient link when the recipe is edited.
- A kitchen field that is not text is refused instead of being read as empty, which could clear a stored amount or date.
- Removing a kitchen item always refreshes the list and says why when it did not work.

### Changed in 0.0.15

- `pnpm db:seed-ingredients` also sets the category and staple flag of existing ingredients. It never changes a name, so user corrections are kept. Run it after `pnpm db:migrate`.
- The kitchen page is no longer a placeholder.
- Barcode scanning is planned in v1; if it does not fit, it is the first item after the release (Roadmap, Development plan and technical documentation).
- Tests now check that kitchen updates and deletes are limited to the signed-in user, and that every starter ingredient has exactly one category.
- The kitchen server actions have their own tests.
- The URL import form tests wait for the form to be rebuilt before reading its fields, so they no longer fail at random on a busy machine.

## [0.0.14] - 2026-12-09

### Added in 0.0.14

- **The URL importer reads RDFa and microdata.** A page with no JSON-LD recipe is now read from its inline markup: `typeof="Recipe"` with `property`, or `itemscope` with `itemtype` and `itemprop`. The values are mapped into the same recipe fields as JSON-LD, so the same checks apply. Tested with a fixture cut from a real Bulgarian RDFa page.

- **Ingredient rows and ordered-list steps for partly marked-up pages.** An ingredient marked up without its quantity now takes the text of its whole row (the nearest `li` or `tr`). When the recipe marks no steps, the first ordered list in it gives the steps. Found with a real Bulgarian RDFa page that was refused as "no name, ingredients or steps".

### Fixed in 0.0.14

- **Markup reader crash on names such as `<constructor>`.** The implied-close rules are now a `Map`, so an inherited object property can no longer be mistaken for a rule and throw during an import.
- **List items that are not closed.** `<li><p>Salt<li><p>Oil` gave one ingredient ("Salt Oil"). A new list item now closes the nearest open item, even through an open paragraph, and nested lists keep their own items.

- **Markup reader review fixes.** An explicit `content` value wins over the ingredient row text. A type from another vocabulary that ends in `Recipe` no longer replaces the schema.org recipe. Properties and ordered lists nested inside a named element are read. A nested item keeps its `@type`, so a section's name appears in the steps as it does for JSON-LD.

### Changed in 0.0.14

- JSON-LD is still read first; the inline markup is only the second source.
- `.prettierignore` skips the HTML test fixtures, which are excerpts of real pages and are not complete documents.

## [0.0.13] - 2026-12-06

### Added in 0.0.13

- **Ingredient model (start of M5).** Every ingredient line is now read into quantity, unit, name, note and an optional flag, and the name is linked to a canonical ingredient when the dictionary knows it. The original line is always kept and shown as before; there is no change in the UI. This is the base for the pantry and the "What can I have for dinner?" search.
- **Parser** `lib/ingredients/parse-ingredient.ts`: our own rules, English and Bulgarian, never throws. Handles integers, decimals with `.` or `,`, fractions, mixed numbers, vulgar fractions, ranges, attached units (`500g`), "a pinch of", "half a cup", "about", notes in parentheses or after a comma, "optional" / "по желание", and a trailing "to taste" / "по вкус".
- **Units** `lib/ingredients/units.ts`: about 40 unit keys with English and Bulgarian spellings, no conversion; ambiguous spellings (`t`, `T`, `c`, `in`, `сл`) are left out on purpose.
- **Matcher** `lib/ingredients/ingredient-matcher.ts` and the cached dictionary loader `ingredient-dictionary.ts` (5 minutes per process; a failed load never blocks a save).
- **Seed** `lib/ingredients/seed-data.ts`: about 270 common ingredients with English and Bulgarian names, plural and singular written out. Checked by integrity tests (unique keys, no spelling shared by two ingredients, both languages present).
- **Migration** `drizzle/0008_add-ingredient-model.sql`: new tables `ingredients` and `ingredient_names`; new columns on `recipe_ingredients` (`quantity`, `quantity_max`, `unit`, `name`, `note`, `optional`, `ingredient_id`).
- **Scripts** `pnpm db:seed-ingredients` (idempotent, keeps user corrections) and `pnpm db:backfill-ingredients` (reads the lines saved before this version; `-- --dry` only counts). Run `pnpm db:migrate`, then the seed, then the backfill.
- Tests for the parser, units, matcher, seed data, dictionary cache, seed and backfill (with a fake database) and the store.

### Changed in 0.0.13

- **Recipe page: the units follow the recipe's language, not the page's.** An English recipe on the Bulgarian page used to show "30 мин", "8 порции" and "250 ккал" next to English text. Now the numbers with units, the servings count and the decimal mark of scaled amounts use the language of the recipe (`lib/recipes/recipe-translator.ts`), while headings, labels and buttons stay in the page language. The title, description, keywords, ingredients and steps carry a `lang` attribute. Tests for both directions. Real translation of the recipe text is still M9.
- The backfill only updates a line that is still unread (`name IS NULL`), so a recipe saved while it runs is not overwritten with the result for the old text. The timing limit of one `html-text` test (a 1,000,000-character hostile input) is 3 seconds, because code coverage slows it down.
- **Parser:** an amount that rounds to zero (`1/10000 tsp`) is not read and stays in the name; a malformed number (`1,2,3 cups flour`, `2-1,2,3 cups`) is not cut into a quantity and leftover text; a percentage (`2% milk`, `1-2 % milk`) is part of the name, not an amount.
- `isDryRun` (in `lib/ingredients/backfill-ingredients.ts`) reads the `--dry` flag from any position, so it works with or without a leading `--` from pnpm; tested.

- `createRecipe` and `updateRecipe` parse and match the lines before the transaction and write the new columns. Importing a recipe uses `createRecipe`, so it is covered too.
- `docs/Technical_documentation.md` (sections 4.1, 6.2, 8.2, 15), `docs/Development_plan.md` (M5 items ticked) are updated.

### Fixed in 0.0.13

- **Review fixes on PR #15.**
  - The backfill stops before writing when the dictionary cannot be loaded, instead of marking lines read with no link. A line saved during an outage is matched again the next time that recipe is saved, and only then linked if the dictionary has the name; the docs and comments now say so.
  - The matcher prefers the longest known name. "fresh minced beef" resolves to `ground-beef`, not `beef`, and "ground lean beef" resolves to `ground-beef` too.
  - A malformed mixed fraction (`1 1/2/3 cups flour`) is no longer read as the amount `1`.
  - Percentages with a vulgar fraction or a leading dot (`1½% milk`, `.5% milk`) stay in the name. A leading dot that starts an amount is kept in the name (`.5% milk` no longer becomes `5% milk`).
  - The servings count and the times and nutrition values carry the recipe's `lang` attribute, so they are not announced in the page language.

## [0.0.12] - 2026-12-05

### Added in 0.0.12

- **Add a recipe from a link (M4).** New page `/recipes/import` ("Add from a link", a button in the library next to "Add recipe"). The user pastes the address of a recipe page; the server downloads it, reads the schema.org `Recipe` from its JSON-LD, copies the photo, saves the recipe and opens it, so the user can change anything with the normal edit form. No new package: the JSON-LD scripts are cut out of the page text and parsed, then validated with the same Zod schema as the recipe form (`recipeInputSchema`).
- **Safe fetching of user-supplied addresses (SSRF protection).** `lib/net/ip-guard.ts` decides whether an IP address may be connected to (private, loopback, link-local and cloud-metadata ranges, carrier-grade NAT, multicast, reserved and documentation ranges, and IPv4 addresses hidden in IPv6 forms; an address it cannot read is refused). `lib/net/safe-fetch.ts` fetches a page or picture: only `http` and `https` on ports 80 and 443, no credentials in the address, the host is resolved by the app and refused when any answer is not public, the connection is pinned to a checked address (so DNS rebinding cannot swap it), redirects are followed by hand (at most 5) and each hop is checked again, a size limit counted after decompression (a gzip bomb is cut off), a 10 second deadline for the whole call, only the named content types, a clear `User-Agent`, no cookies.
- **What is read from a page** (`lib/recipes/import/`): the recipe may be the block itself, in a list, in `@graph` or nested; instructions as text, a list, `HowToStep` or `HowToSection` objects; ISO 8601 durations; `recipeYield`; category, cuisine, keywords, diets and nutrition; the photo (text, `ImageObject` or a list; relative addresses resolved against the page). Tags are removed and entities decoded, over-long texts are cut to the form's limits. The page text is decoded in its own charset (windows-1251 pages work). The language is `inLanguage`, else the `lang` of the page, when it is `en` or `bg`, otherwise the language of the user's screen.
- **Photo copy.** The picture is downloaded with the same safe fetcher (at most 5 MB, images only), must be a JPEG, PNG or WebP by its first bytes (no SVG), and is uploaded to Cloudinary with an incoming transformation (`c_limit,w_1600,h_1600`) so it is shrunk before it is stored. If anything fails, the recipe is imported without a photo.
- **Duplicates.** New column `recipes.source_url` (migration `drizzle/0007_add-recipe-source-url.sql`, with an index on `(user_id, source_url)`) holds the link in a comparable form (`normalizeSourceUrl`: no fragment, no tracking parameters such as `utm_*`, `fbclid` and `gclid`, lower-case host, `http` and `https` alike, sorted parameters, no trailing slash). The importer checks it before downloading anything, and again for the address after redirects, and shows "You already have a recipe from this page" with a link to it. `createRecipe` and `updateRecipe` keep the column in step, so recipes written by hand with a link are found too. **Limitation:** the migration does not fill the column for recipes saved before 0.0.12, so the duplicate check does not find them (even when they have a source link) until they are saved again: open the recipe, choose **Edit** and **Save**. A downloaded recipe is stored under the address the page was read from, after redirects. Run `pnpm db:migrate` after pulling this.
- **Paste the page HTML.** When a site blocks the server, the user can open the page in the browser, copy its source and paste it into a folded section of the import form (up to 2 MiB, counted in bytes); the link is then optional and only kept as the source. The section opens by itself after an error it could fix.
- **The recipe page shows the source site** (already built for the form's source link); an imported recipe keeps the link in `isBasedOn` of its JSON-LD.
- `Recipes.import` messages and `Recipes.list.importRecipe` in both languages (draft Bulgarian wording, to be reviewed).
- Tests: the IP rules (every blocked range, the addresses just outside them, IPv4 hidden in IPv6, anything unreadable), the safe fetcher against a real local server with a fake resolver (blocked literals and odd spellings, a host with one private answer, redirects to internal hosts, a redirect loop, size limits including a compressed bomb, content types, gzip, deflate and Brotli, timeouts, a connection cut in the middle), the link normalizer, text cleaning, charset decoding, the JSON-LD finder (including a page of 250,000 unfinished tags, which must stay fast) and mapper (instruction shapes, durations, yields, nutrition, language, photo addresses), the page reader, the photo copy (what the server says about the type is ignored), the import action (order of the checks, duplicates, every error, the paste mode, cleanup after a failed save), the store (the comparable link on create and update, the duplicate lookup) and the form. 1,160 tests in total, coverage 96%.

### Changed in 0.0.12

- `uploadImage(config, bytes, type, incomingTransformation?)` can ask Cloudinary to transform the picture before storing it; the parameter is part of the signature. `recipe-photo.ts` has a new `storeImage` (the upload and the address), now also used by `prepareRecipePhoto`.
- `RecipeRow` has `sourceUrl`.
- **Ingredient parsing moved** from M4 to the start of M5 (planned as v0.0.13: keep the original line, parse it into quantity, unit, ingredient and note with our own rules and two dictionaries, units and ingredients, in English and Bulgarian). In 0.0.12 ingredient lines are stored as written.
- `.github/instructions/security.instructions.md`: the rules for outbound requests now describe `safeFetch`; every request to a user-supplied address must go through it. `docs/Technical_documentation.md` (sections 3, 6.2, 8.1, 8.7 and 12), `docs/Development_plan.md` (M4 items ticked, the open decision on parsing) and `docs/Roadmap.md` (importer extras) are updated.
- Decision: Tavily is not used. Its Extract API returns plain text, not JSON-LD, so it would need its own parsing; it stays a roadmap idea for sites without JSON-LD.

### Fixed in 0.0.12

- Second review round: the paste section stays open when the user clears its text (its open state is kept apart from the text); the page readers find tags the way a browser does (`findOpeningTag` in `lib/recipes/import/html-tag.ts` walks the tags in order), so a `<!--` inside a quoted attribute no longer hides the recipe script and nothing inside a comment, `<style>`, `<textarea>` or `<title>` counts; HTML comments in imported text are removed whole before tags are read, so a quote inside a comment can no longer make the comment and later tags leak into the text.
- Review fixes in the importer: a failed duplicate lookup is answered as "save failed" with the typed link; a recipe from a redirected link is stored under the final address; the pasted HTML limit is counted in bytes (2 MiB) and the pasted text is no longer sent back in the form state (a retried Cyrillic paste could exceed the 3 MB body limit); the link is checked with a Zod schema; the link placeholder is a translated message; `Content-Length` is only used as a shortcut for responses without a content encoding (the limit is on decoded bytes); the production DNS test mocks `node:dns`.
- Review fixes in the page readers: `<meta>` charset declarations are read from real `charset` and `http-equiv="Content-Type"` attributes; scripts and `<html>` tags inside HTML comments are ignored; entity names are case-sensitive (`&Eacute;` is É) and only listed names count (`&constructor;` stays text); a `>` inside a quoted attribute value no longer ends a tag in imported text; instructions nested deeper than allowed refuse the recipe instead of saving a partial one; very long instruction lists give "unusable recipe" instead of a `RangeError`; nutrition amounts are converted from their written unit (`500 mg` of protein is 0.5 g) and left out when the unit is not known.
- The page language is read from the real `lang` attribute of the `<html>` element (then `xml:lang`), by its whole name, so `data-lang` no longer wins. The tag reader moved to `lib/recipes/import/html-tag.ts` and is shared with the JSON-LD reader.
- The importer reads a photo's `contentUrl` when its `url` is empty or unusable (the first usable address of each picture counts, `url` first), and accepts a recipe `name` given as a list (the first non-empty name is used).
- `htmlToLines` (imported text) now removes tags in one forward pass instead of `/<[^>]*>/`. A `<` only starts a tag when a letter, `/`, `!` or `?` follows, so "Use < 1 tsp salt; cook > 10 min" is kept whole. The old pattern took about 4 to 8 seconds on 100,000 `<` characters and grew with the square of the length; now 1 million take about 100 ms at most.
- The JSON-LD reader (`extract-json-ld.ts`) now reads a `<script>` opening tag attribute by attribute: a `>` inside a quoted value no longer ends the tag, and only an attribute named exactly `type` counts (not `data-type` or text inside another value), so the right script is chosen.
- `safeFetch` now closes the connection whenever it stops early (redirect, error status, wrong content type, too large, deadline). Before, a redirect or error answer with an endless body was read and thrown away with `resume()`, which kept the socket open without a deadline or size limit.
- The address guard (`lib/net/ip-guard.ts`) now allows IPv6 only inside `2000::/3`, minus the documentation (`2001:db8::/32`, `3fff::/20`) and protocol (`2001::/23`) ranges, instead of blocking a list of ranges. This closes the local-use NAT64 prefix `64:ff9b:1::/48`, which could reach any IPv4 address (cloud metadata included), and refuses unallocated space such as `fbff::`.
- Recipe forms (add, edit, import) started fresh when you come back to them. With `cacheComponents`, Next keeps a page you left hidden, so the import form still showed an old warning and the edit form still showed the name from before the last save. The edit page is also revalidated after a save.

## [0.0.11] - 2026-12-04

### Added in 0.0.11

- **Servings scaling.** On the recipe page, "Fewer servings" and "More servings" buttons (with a "Back to N" button) scale the amounts of the ingredient list. `scaleIngredientLine` (`lib/recipes/scale-ingredient.ts`) multiplies the leading amount of each line and keeps the rest as written. It reads `2`, `1.5`, `1,5`, `1/2`, `1 1/2`, `1½`, `½`, `1,500` and ranges (`2-3`, `2 to 3`, `2 до 3`). Small results become kitchen fractions (`1 ½`), a number written as a decimal stays a decimal, the decimal mark follows the page language, and large amounts are rounded. Lines without a leading amount (`salt to taste`) are left as they are, with a short hint. Nothing is saved; the stored recipe is never changed. `parseServings` reads the starting number from `recipeYield`.
- **One photo per recipe (Cloudinary).** The add and edit forms have a "Photo" field with a preview. The browser makes the photo smaller first (`shrinkImage`: at most 1,600 px on the long side, a JPEG of a few hundred kilobytes, turned upright, camera metadata dropped), the server checks it again (at most 2 MB; the real type from the first bytes, JPEG, PNG or WebP only, never from the name) and uploads it to Cloudinary with a signed request and a random id made on the server. The edit form can replace or remove the photo. No new package: the signature uses Node's `crypto` and the upload is a plain `fetch` with a timeout.
- **Photos on the cards and the recipe page.** Cards show a 4:3 photo (a plain placeholder when there is none); the recipe page shows a large photo with the recipe name as its alt text. `next/image` uses a custom Cloudinary loader (`images.loaderFile`), so Cloudinary picks the format, quality and size and Vercel's image optimizer is not used.
- **Photo and recipe stay together.** New column `recipes.image_public_id` (migration `drizzle/0006_add-recipe-image-public-id.sql`); the delivery address is also stored as `image` in the JSON-LD. A photo is uploaded only after the form's text passed validation; if the recipe then fails to save, the new photo is deleted again. A replaced or removed photo, and the photo of a deleted recipe, is deleted from Cloudinary only after the database change succeeded, and a failed delete is only an unused file.
- Photos are switched off, with a clear message, while the Cloudinary variables are missing. New variables in `.env.example`: `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` and `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`.
- `Recipes.form` and `Recipes.detail` messages in both languages (draft Bulgarian wording, to be reviewed).
- **Roadmap:** a photo gallery, cleanup of Cloudinary images when a user is deleted, HEIC support, and servings scaling with unit conversion.
- Tests: the scaling rules (fractions, decimals with a comma or a dot, ranges, lines that are not scaled, both languages), the scaler component and its use on the recipe page, the Cloudinary signature (checked against the example in Cloudinary's docs), upload and delete with a faked `fetch` (the secret is never sent), the file checks (real type from the first bytes, size limit, a file that lies about its name or type), the browser shrink with a faked canvas, the photo logic of the create, edit and delete actions (nothing uploaded for a form with mistakes in it, cleanup after a failed save, replace, remove), the store (create with a photo, keep, set and remove on update), the form (the small copy is what is sent, the photo survives a submit with mistakes in it, the Save button waits, remove) and the cards and recipe page. 696 tests in total, coverage 94%. One real upload, delivery and delete was also run against the Cloudinary account.

### Changed in 0.0.11

- `createRecipe(userId, input, image?)` and `updateRecipe(userId, recipeId, input, image)` take the photo. `updateRecipe` now returns `{ replacedImageId } | null` (it returned a boolean) and `deleteRecipe` returns `{ imagePublicId } | null`, so the actions can delete the old photo afterwards. `RecipeSummary` has `imagePublicId`; `RecipeForm`'s `recipe` prop has `imagePublicId`; `RecipeFormState.formError` has four new photo errors.
- `next.config.ts`: `images.loader: 'custom'` with `loaderFile`, and `serverActions.bodySizeLimit: '3mb'` (the default is 1 MB; Vercel allows 4.5 MB). Restart the dev server after pulling this.
- `vitest.setup.ts` replaces `next/image` with a plain `<img>` in tests.
- `docs/Technical_documentation.md` (data model, sections 8.7 and the new 8.11, the Cloudinary free-plan numbers), the development plan (M3 is complete) and the roadmap describe the new state.
- `updateRecipeAction` checks ownership (`ownsRecipe`, a new store function) after validation and before the photo upload, so a request for someone else's recipe uploads nothing. `updateRecipe` still checks the owner in the write. Found in code review.
- A failed save no longer deletes the new photo blindly: `discardUnsavedPhoto` first asks whether a recipe of the user points at it (`userHasImage`), because a commit can succeed and its answer get lost. When the database cannot answer, the photo is kept. Found in code review.
- `RecipeImageField`: photo choices are numbered so a slow older photo can no longer replace a newer one or end the "preparing" state early, clearing the photo (or emptying the picker) drops work in flight, and "Clear" resets the native file input so the same file can be chosen again. Found in code review.
- `scaleIngredientLine`, three fixes found in code review: `100 % juice` (a space before the percent sign) is no longer scaled; a small amount is never shown as zero (`1/8 tsp` at a quarter of the servings is `0.031 tsp`), while an amount near a positive whole number is still rounded to it; and a number is read whole or not at all (`1.125 kg` doubles to `2.25 kg`, `1,5555 kg` is left unchanged, instead of giving `2.125 kg`). `hasLeadingAmount` and the scaler now share one reader, so the "other lines stay as written" hint is shown for percentages too.
- Removing the photo of a recipe (edit form): the checkbox is replaced by a red "Delete photo" button with a confirmation dialog. Confirming marks the photo for removal and shows a note with an **Undo** button; the photo is deleted when the form is saved, as before. Found while testing. New messages `photoDelete*`, `photoRemovalNote` and `photoRemovalUndo` (the old `photoRemove` is gone), both languages.
- The photo field of the recipe form: a green "Choose photo" button with an upload icon replaces the bare file input (which looked like a text field), the "Clear the chosen photo" button is red like the other delete buttons, and the field is a labeled `<fieldset>`, and **Undo** (after "Delete photo") is green like Save. The native input stays in the page, visually hidden, so keyboard and screen reader use is unchanged. New messages `photoChoose` and `photoChooseAnother`. Found while testing.
- Photos are shown whole (`object-contain` on a plain background) instead of cropped to fill the box, so a portrait photo no longer loses its top and bottom; the recipe page's photo box is 4:3 (it was 16:9) and at most 42 rem wide. Found while testing.
- Second code review (CodeRabbit), fixed:
  - `updateRecipeAction`: a failing owner check (`ownsRecipe` throws) now returns the same recoverable "could not save" answer as a failed save, with what the user typed, instead of an error page.
  - `RecipeImage` shows nothing, and cards show the placeholder, while `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` is not set; the loader throws instead of returning the public id as an address (`canShowPhotos`, `publicCloudName`).
  - `uploadImage` reads the answer with a 64 KB limit and refuses redirects (`deleteImage` too), and when the outcome is uncertain (timeout, dropped connection, unreadable, invalid or too large answer) it deletes the id it asked for, so no photo is left without a recipe.
  - `scaleIngredientLine`: an amount is read whole or not at all also for fractions (`1/2.5`, `1 1/2.5`, `1½.5` are left unchanged); a range whose second end cannot be read (`1-1,5555 kg`) is left unchanged instead of scaling one end; a zero denominator in a mixed fraction (`1 1/0`) is no amount; each end of a range keeps its own decimal style (`1-1.5` by 3 is `3-4.5`).
  - Decision: photo addresses stay unsigned and are documented as an exception to the ownership rule (`.github/instructions/security.instructions.md`, technical documentation); private photos with signed addresses are on the roadmap.
- Technical decision: the planned `image_url` column is not added; the address is made from the public id, so there is one source of truth.

### Not in 0.0.11

A photo gallery, HEIC support outside Safari, cleanup of Cloudinary images when a user is deleted, unit conversion in the scaler, and the ingredient dictionary.

## [0.0.10] - 2026-12-04

### Added in 0.0.10

- **Search the library.** A search box on `/recipes`: every word must appear in the recipe name or in an ingredient line (`ILIKE`, case-insensitive for Latin and Cyrillic, with `\`, `%` and `_` escaped so a word is plain text). At most 5 words of 50 characters are used.
- **Filters:** maximum total time (15, 30, 60 or 120 minutes; recipes without a time are hidden while it is on), diet (the 11 schema.org diets), and cuisine (a select filled with the user's own cuisines, compared without regard to case). They combine with each other, with the search and with the existing favorites tab.
- **All state is in the URL** (`q`, `time`, `diet`, `cuisine`, `favorites`, `page`), so a result can be bookmarked or shared. `parseRecipeFilters` ignores anything that is not a known value or is repeated. `libraryHref` builds every link (tabs, pages, "Clear"), so each keeps the search and the filters.
- `RecipeSearchForm`: a plain `<form method="get">` with no `action` (works without JavaScript and needs no locale handling), a Search button and a "Clear search and filters" link. A cuisine from the link that no recipe uses is still shown in the select.
- A "No recipes match" message that is separate from "No recipes yet" and "No favorites yet".
- **New columns** `recipes.cuisine` (`text`, null when empty) and `recipes.diets` (`text[]`, not null, default empty), migration `drizzle/0005_add-recipe-cuisine-and-diets.sql`. `createRecipe` and `updateRecipe` write them in the same statement as the JSON-LD. There is no backfill; recipes saved before 0.0.10 get them when edited and saved again.
- `listCuisines(userId)` for the cuisine select.
- `Recipes.list` messages in both languages for all of the above (draft Bulgarian wording, to be reviewed).
- **Roadmap:** a controlled vocabulary (keys with English and Bulgarian labels, synonyms mapped on import) for cuisine, category and similar labels, to be done with the URL importer and the ingredient dictionary; and an equipment filter.
- Tests: parsing and links of the filters (including invalid, repeated and oversized values, and reading a link back), the SQL of every condition (rendered and compared) and of the cuisine list, the new columns on create and update, and the list with the search form (fields, selected values, links that keep the filters, the three empty states, Bulgarian texts). The real queries were also run once against the Neon database inside a rolled-back transaction (Cyrillic case, escaping, time, diet, cuisine).

### Changed in 0.0.10

- `listRecipes(userId, page, filters)` takes a `RecipeFilters` object instead of the `favoritesOnly` flag; `RecipeList` takes `filters` and `cuisines` instead of `favoritesOnly`. `RecipeListContent` and the page accept the new query parameters.
- `docs/Technical_documentation.md` (data model, new section 8.10), the development plan (M3 items) and the roadmap describe the new state.

### Fixed in 0.0.10

- Review fix: the search form is keyed by the applied filters (`libraryHref(filters)`), so it starts again when they change. The fields are uncontrolled, and the form stays mounted across query changes, so edits that were never sent used to survive "Clear search and filters" and a later Search would send them. A test checks the displayed values and what the form would submit.

- Review check: when an edit clears the cuisine and the diets, the merge drops `recipeCuisine` and `suitableForDiet` from the stored JSON-LD (the builder leaves them `undefined`, which overrides the stored values and is left out of the JSON), so the columns and the JSON-LD agree. Store tests now trace an Italian/VeganDiet recipe through a clearing edit and a replacing edit.

### Not in 0.0.10

Images (Cloudinary), servings scaling, the ingredient dictionary, an equipment filter, a category filter, sorting options and a result count. Cuisine and category stay free text, so "Bulgarian" and "Българска" are separate entries in the cuisine select until the vocabulary is built.

## [0.0.9] - 2026-12-02

### Added in 0.0.9

- **Edit a recipe.** `/recipes/[id]/edit` shows the same form as `/recipes/new`, filled in with the stored recipe (`RecipeEditContent`, `recipeToFormValues`). `updateRecipeAction` (`app/[locale]/recipes/[id]/edit/actions.ts`) authenticates, validates with Zod and calls `updateRecipe`, which locks the row (`SELECT ... FOR UPDATE`, scoped by recipe and owner), merges the new JSON-LD into the stored one (`mergeRecipeJsonLd`: fields the form does not manage are kept, cleared ones are dropped), updates the row and `updated_at`, and replaces the ingredient lines, all in one transaction. A missing recipe, or one that belongs to someone else, shows the not-found page.
- **Delete a recipe with a confirmation.** The detail page has a "Delete" button that opens a dialog (new shadcn `alert-dialog`, with focus on "Keep recipe"). Confirming sends `deleteRecipeAction` (`app/[locale]/recipes/actions.ts`), which deletes `WHERE id AND user_id` (the ingredient lines go with it through `ON DELETE CASCADE`) and opens the library. Deleting a recipe that is already gone is not an error.
- **Favorites.** New column `recipes.is_favorite` (migration `drizzle/0004_add-recipe-is-favorite.sql`, default `false`, so existing recipes are unaffected). A heart button on every card and on the detail page (`FavoriteButton`, a plain form, so it works without JavaScript; `aria-pressed` tells whether it is on). `setFavoriteAction` validates the recipe id and the new state and does not change `updated_at`. The list has an "All recipes / Favorites" filter (`/recipes?favorites=1`, parsed by `parseFavoritesFilter`) that stays on while moving between pages, and its own message when there are no favorites.
- **More schema.org fields, all optional** (stored in `recipes.data`, no new columns): description, category (`recipeCategory`), cuisine (`recipeCuisine`), keywords (comma-separated in the form, a list in the data), the diets a recipe is suitable for (`suitableForDiet`, the 11 schema.org `RestrictedDiet` values), nutrition per serving (calories, protein, carbohydrates, fat, saturated fat, fiber, sugar, sodium, stored as text with a unit such as "12 g"), and a link to the original recipe (`isBasedOn`, web links only: `http` or `https`, never fetched). The form keeps diet, nutrition and source in folded sections that open when they hold a value or an error. The detail page shows them (description, category and cuisine facts, diet and keyword badges, a nutrition table, the source link in a new tab with `rel="noopener noreferrer"`).
- `RecipeTextField`, `RecipeFormSection` and `RecipeDietFields` (form building blocks), `readFormLocale` (shared by the three actions), `readRecipeDetails` now reads every stored fact with validation (other tools and later importers write the same column; a link that is not a web link is dropped).
- `Recipes` messages in both languages for all of the above (draft Bulgarian wording, to be reviewed). New shadcn component `alert-dialog`.
- Tests: input validation of the new fields, the JSON-LD builder, merge and validated reader, the store (update, delete, favorite, filter; the SQL of the owner checks is rendered and compared), the three server actions (owner from the session, bad ids, bad locale, not found, failed save), the form (edit mode, folded sections, error handling), the detail page (facts, dialog, heart), the list (heart, filter, pagination with the filter). 381 tests in total, coverage 91%.

### Changed in 0.0.9

- `RecipeForm` takes an optional `recipe` (id and starting values) to become the edit form; the add form is unchanged. Both use the shared fields.
- `listRecipes(userId, page, favoritesOnly)` and `RecipeSummary` now carry `isFavorite`.
- Review fixes: the ingredient and step lists on the detail page use stable keys (the text plus how many identical lines came before it) instead of the array index, and tests cover source links with a web scheme but an address that does not parse (`https://%`) and repeated lines. The nutrition reader takes the whole number token (sign, decimals, exponent), so a small value stored as `"1e-7 g"` is no longer read back as 1 and changed by an untouched save; negative values are dropped. The diet group of the form is marked `aria-invalid` when it has an error. `updateRecipeAction` checks the bound recipe id as a UUID after authentication and shows the not-found page for anything else, before the store is called.
- `docs/Technical_documentation.md` (data model, new section 8.9), the development plan (M3 items) and this changelog describe the new state. Tests build recipes with `makeRecipeInput` (`__tests__/recipe-fixtures.ts`), so a new optional field only needs adding in one place.

### Not in 0.0.9

Images (Cloudinary), search and the other filters (time, diet, cuisine, equipment, ingredients), servings scaling, and the ingredient dictionary. Category and cuisine are free text for now; they get normalized when the filters are built.

## [0.0.8] - 2026-12-02

### Added in 0.0.8

- Recipe library, first part (M3). New tables in `lib/db/schema.ts` (migration `drizzle/0003_create-recipes.sql`): `recipes` (owner, the full schema.org `Recipe` in `data`, name, language, prep, cook and total minutes, timestamps; deleting a user deletes their recipes) and `recipe_ingredients` (the ingredient lines in order, as written). Only the columns this version uses were added.
- `/recipes` now lists the signed-in user's own recipes, newest first, as cards, 20 per page with Previous and Next links (`/recipes?page=2`; a missing or invalid `page` shows the first page), an empty state and an "Add recipe" button. `/recipes/new` is the add form: name, recipe language, prep and cook time, servings, ingredient rows and step rows. `/recipes/[id]` shows one recipe; a recipe that does not exist or belongs to someone else shows the same not-found page, so its existence is not revealed.
- Server action `createRecipeAction` (`app/[locale]/recipes/new/actions.ts`): authenticate, validate with Zod, store the recipe and its ingredient lines in one transaction, revalidate, open the new recipe. The owner always comes from the session, never from the form, and the page language from the form is checked against the supported locales. Field errors are returned as codes and shown translated next to each field, and the form is filled in again.
- `requireCurrentUser()` (`lib/users/require-user.ts`) wires in the sign-in fallback from 0.0.7: it returns the user's `users` row (creating it from Clerk if the webhook has not delivered it) or sends a visitor to the sign-in page of their language. Your `users` table now gets its rows when a signed-in user opens a recipes page.
- `lib/recipes/`: `recipe-input.ts` (Zod schema with length and range limits, form reading, field error codes), `recipe-json-ld.ts` (builds the schema.org `Recipe` with `schema-dts` types, and reads steps and yield back with validation), `recipe-store.ts` (create, list and get, all scoped by user; an id that is not a UUID never reaches the database) and `recipe-form-state.ts`.
- `components/recipes/`: `RecipeList`, `RecipeDetail`, `RecipeForm`, `RecipeRowFields` (add and remove rows), `RecipePageSkeleton` and two thin async wrappers. New shadcn components: `input`, `textarea`, `label` and `native-select`.
- `Recipes` messages in both languages (draft Bulgarian wording, to be reviewed).
- Package `schema-dts`.
- Tests for the input validation, the JSON-LD builder and reader, the store, `requireCurrentUser`, the server action (owner from the session, bad locale, failed save, visitor), the list, the detail page, the row fields and the form. 217 tests in total, coverage stays above 80%.

### Changed in 0.0.8

- `/recipes` is no longer a placeholder page; `Pages.recipes.description` was reworded, and the placeholder-pages test no longer covers it.
- `docs/Technical_documentation.md` (layout, data model, new section 8.8, pages), the development plan (M3 split over v0.0.8 and v0.0.9, three items ticked) and the changelog describe the new state. The "nothing calls the fallback yet" notes from 0.0.7 are replaced.
- Review fixes: the add form locks its fields while a recipe is being saved, so a failed save cannot erase what was typed meanwhile; the name field is marked `aria-required`; ingredient and step rows point at their error message; the recipe list is paginated (20 per page, `MAX_PAGE` 9999). The docs no longer say a missing recipe gives an HTTP 404: the page streams, so the status is 200 with `noindex` (see section 8.8).

### Not in 0.0.8

Editing a recipe, favorites, images (Cloudinary), search and filters, servings scaling and the ingredient dictionary. They follow in v0.0.9 and later milestones.

## [0.0.7] - 2026-12-01

### Added in 0.0.7

- Database: Postgres on Neon with Drizzle ORM (`drizzle-orm`, `drizzle-kit`, `@neondatabase/serverless`, `ws`). `lib/db/index.ts` creates the client lazily with Neon's WebSocket `Pool` driver (so transactions work) from `DATABASE_URL`; `drizzle.config.ts` runs migrations over `DATABASE_URL_UNPOOLED`, reading `.env.local`.
- First migration `drizzle/0000_create-users.sql`: the `users` table (`id` uuid, `clerk_user_id` unique, `email`, `display_name`, `locale` `en` or `bg`, `created_at`, `updated_at`) and the `locale` enum. Schema in `lib/db/schema.ts`. New scripts `db:generate`, `db:migrate` and `db:studio`.
- Clerk webhook `POST /api/webhooks/clerk` (`app/api/webhooks/clerk/route.ts`): verifies the Svix signature with `verifyWebhook` before anything else, validates the payload with Zod, then upserts on `user.created` and `user.updated` and deletes on `user.deleted`. Retries are safe (the upsert is one idempotent statement). Other event types are acknowledged and ignored.
- Fallback sync `getOrCreateCurrentUser()` (`lib/users/current-user.ts`): creates the `users` row from the Clerk session when the webhook has not delivered it yet. Nothing calls it yet; the first feature that needs the signed-in user's row will.
- `zod` (validation of webhook payloads) and `tsx`, `dotenv`, `@types/ws` (dev tooling).
- `.env.example` now also lists `DATABASE_URL`, `DATABASE_URL_UNPOOLED` and `CLERK_WEBHOOK_SIGNING_SECRET` (placeholders only).
- Protection against delayed webhook events (CodeRabbit review): a `deleted_users` tombstone table (migration `drizzle/0001_add-deleted-users.sql`, ids only, no personal data). `user.deleted` records the tombstone and deletes the row in one transaction; `user.created` and `user.updated` do nothing for a deleted user. Both take a per-user advisory lock, so they cannot race. `upsertUser` now returns `null` for a deleted user, and the fallback sync returns `null` too.
- The fallback sync is insert-only (CodeRabbit review): `insertUserIfMissing` (`lib/users/user-store.ts`) inserts with `ON CONFLICT DO NOTHING` and returns the stored row, so a row a webhook created after the fallback's lookup, with newer email or name data, is never overwritten by older Clerk session data. It also honors the deletion tombstone and takes the same per-user lock. The webhook still uses the updating `upsertUser`.
- Protection against stale webhook updates (CodeRabbit review): the `users` table keeps Clerk's `updated_at` of the snapshot it was written from in `clerk_updated_at` (migration `drizzle/0002_add-clerk-updated-at.sql`, epoch default meaning "unknown"; separate from our own `updated_at`). The upsert only updates when the incoming snapshot is newer (`ON CONFLICT ... DO UPDATE ... WHERE clerk_updated_at < incoming`, inside the locked transaction), so a delayed older `user.updated`, a late `user.created` or a retry leaves the stored row as it is. The webhook payload must now carry a numeric `updated_at`, and the fallback sync stores the Clerk session's `updatedAt`.
- The database pool has an `error` listener (CodeRabbit review): a dropped idle connection no longer ends the Node process as an uncaught exception. The handler logs a generic message only, never the error or the connection string.
- Tests for the payload parsing and mapping, the user store, the fallback sync, the database client and the webhook route (signature rejection, valid events, idempotent retry, malformed payloads). 140 tests in total (including delete-then-delayed-update), coverage stays above 80%.

### Changed in 0.0.7

- The `locale` column is only written when a user row is created, so a Clerk update (Clerk rarely knows the locale) never overwrites a language the user chose in the app.
- Clerk dashboard (Development instance): email verification at sign-up is back on, using the emailed code. Sign-up with a second address was tested and works. The pre-production to-do from 0.0.6 is done for the Development instance; the Production instance must be configured the same way.
- The `fix-comments` prompt now says what to do when a run ends without a push: tell the user the threads are still open and why, and how to finish (run it again after pushing, or add `push`). Triage gained an **already fixed** outcome so that second run goes straight to replying and resolving.
- `.prettierignore` lists `drizzle/meta` (JSON generated by `drizzle-kit`), so formatting does not fight the tool.
- The webhook endpoint is not registered in Clerk yet: it needs a public URL, so Clerk's Developer → Webhooks setup and `CLERK_WEBHOOK_SIGNING_SECRET` are done after the first Vercel deploy. Until then no `users` row is created: the fallback sync exists but no page calls it yet (the first feature that needs the signed-in user's row, planned for M3, will wire it in), so the table stays empty. Recorded in section 7.3 of the technical documentation.
- `docs/Technical_documentation.md`, the development plan, `AGENTS.md`, the Copilot instructions and the database instructions now list Neon, Drizzle and Zod as installed.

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

[0.0.18]: https://github.com/Hombre2014/whatisfordinner/compare/v0.0.17...v0.0.18
[0.0.17]: https://github.com/Hombre2014/whatisfordinner/compare/v0.0.16...v0.0.17
[0.0.16]: https://github.com/Hombre2014/whatisfordinner/compare/v0.0.15...v0.0.16
[0.0.15]: https://github.com/Hombre2014/whatisfordinner/compare/v0.0.14...v0.0.15
[0.0.14]: https://github.com/Hombre2014/whatisfordinner/compare/v0.0.13...v0.0.14
[0.0.13]: https://github.com/Hombre2014/whatisfordinner/compare/v0.0.12...v0.0.13
[0.0.12]: https://github.com/Hombre2014/whatisfordinner/compare/v0.0.11...v0.0.12
[0.0.11]: https://github.com/Hombre2014/whatisfordinner/compare/v0.0.10...v0.0.11
[0.0.10]: https://github.com/Hombre2014/whatisfordinner/compare/v0.0.9...v0.0.10
[0.0.9]: https://github.com/Hombre2014/whatisfordinner/compare/v0.0.8...v0.0.9
[0.0.8]: https://github.com/Hombre2014/whatisfordinner/compare/v0.0.7...v0.0.8
[0.0.7]: https://github.com/Hombre2014/whatisfordinner/compare/v0.0.6...v0.0.7
[0.0.6]: https://github.com/Hombre2014/whatisfordinner/compare/v0.0.5...v0.0.6
[0.0.5]: https://github.com/Hombre2014/whatisfordinner/compare/v0.0.4...v0.0.5
[0.0.4]: https://github.com/Hombre2014/whatisfordinner/compare/v0.0.3...v0.0.4
[0.0.3]: https://github.com/Hombre2014/whatisfordinner/compare/v0.0.2...v0.0.3
[0.0.2]: https://github.com/Hombre2014/whatisfordinner/compare/v0.0.1...v0.0.2
[0.0.1]: https://github.com/Hombre2014/whatisfordinner/releases/tag/v0.0.1
