# Roadmap

Ideas and features beyond version 1. Everything in the agreed v1 scope lives in [Development_plan.md](Development_plan.md).

## Later

- Recipe videos (embed YouTube/Vimeo links; no self-hosted video)
- Notification when a shared original recipe is updated
- Meal planning (explicitly out of scope for v1)
- **Controlled vocabulary for cuisine, category and similar labels.** Today cuisine and category are free text, so "Bulgarian", "bulgarian" and "Българска" are three different filter entries, and imported recipes bring labels such as "Main Course" or "Italian-American". Idea: a small list of keys (for example `bulgarian`, `main-course`) with an English and a Bulgarian label each, chosen from a select in the form with an "Other" option for free text. The importer maps known synonyms to keys (the same idea as `ingredient_names`); unknown values stay free text without a key. The free text stays in `data.recipeCuisine` and `data.recipeCategory` so the schema.org export is unchanged; the key goes into an extracted column that drives the filters. The same mechanism can cover tags. Do it together with the URL importer (M4) and the ingredient dictionary, when messy input arrives and a synonym table pays off.
- Equipment filter in the library (needs the `recipe_equipment` table, with the kitchen in M5)

> Placeholder. New ideas get added here as they come up.
