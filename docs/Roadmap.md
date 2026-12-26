# Roadmap

Ideas and features beyond version 1. Everything in the agreed v1 scope lives in [Development_plan.md](Development_plan.md).

## Next up (mandatory, right after the first release)

- **Importer: recipes with no name, ingredients or steps marked up.** Done in 0.0.14 for pages like `https://www.supichka.com/рецепта/994/хумус-от-бял-боб-със-сушени-домати`: an ingredient takes its whole row, and an ordered list gives the steps. Still open: pages whose steps are not in an ordered list.

## Fallback if it does not fit in v1

- **Barcode scanning for the kitchen (Open Food Facts).** Planned in v1 under M5 (see the Development plan). If it does not fit in v1, it is the first item after the release: scan a product to add a fridge, pantry or freezer item, with the name and amount filled in from the product.

## Later

- **Importer extras (after v0.0.12):** import several links at once; a bookmarklet that sends the page the user is looking at (also helps sites that block the server); a throttle on imports per user; recipes on sites without schema.org JSON-LD (an optional text-extraction fallback such as Tavily Extract, which returns plain text and would need its own parsing, with the key kept server-only); a "re-import" that refreshes a recipe from its page.

- Recipe videos (embed YouTube/Vimeo links; no self-hosted video)
- Notification when a shared original recipe is updated
- Meal planning (explicitly out of scope for v1)
- **Controlled vocabulary for cuisine, category and similar labels.** Today cuisine and category are free text, so "Bulgarian", "bulgarian" and "Българска" are three different filter entries, and imported recipes bring labels such as "Main Course" or "Italian-American". Idea: a small list of keys (for example `bulgarian`, `main-course`) with an English and a Bulgarian label each, chosen from a select in the form with an "Other" option for free text. The importer maps known synonyms to keys (the same idea as `ingredient_names`); unknown values stay free text without a key. The free text stays in `data.recipeCuisine` and `data.recipeCategory` so the schema.org export is unchanged; the key goes into an extracted column that drives the filters. The same mechanism can cover tags. Do it together with the URL importer (M4) and the ingredient dictionary, when messy input arrives and a synonym table pays off.
- Equipment filter in the library (needs the `recipe_equipment` table, with the kitchen in M5)
- **Photo gallery:** several photos per recipe (schema.org `image` already allows a list), with a main photo for the cards and an alt text for each.
- **Clean up Cloudinary images when a user is deleted** (the Clerk webhook removes the recipe rows by cascade, which leaves their photos behind), and ask Cloudinary to invalidate the CDN copy when a photo is deleted.
- **Private photos:** today a photo is reachable by anyone who has its address (a documented exception, see the security instructions). If photos ever need to be private, move the folder to Cloudinary's authenticated delivery and sign short-lived addresses on the server after an ownership check.
- **HEIC photos** in browsers that cannot decode them (convert on the server, or in the browser with a library).
- **Servings scaling with units:** convert units (1,000 g to 1 kg, 16 tbsp to 1 cup) and scale amounts in the middle of a line, once ingredients have structured quantities and units (M4 and M5).

> Placeholder. New ideas get added here as they come up.
