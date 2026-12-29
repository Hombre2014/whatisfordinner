import { sql } from 'drizzle-orm';
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import type { Recipe, WithContext } from 'schema-dts';
import type { Diet } from '../recipes/recipe-input';
import type { EquipmentKey } from '../equipment/catalog';
import type {
  Allergen,
  CookingMethod,
  ProfileDiet,
  SkillLevel,
  SpiceLevel,
  UnitSystem,
} from '../profile/options';
import {
  STORAGE_LOCATIONS,
  type StorageLocation,
} from '../kitchen/storage-locations';

/**
 * Languages the app supports. Kept in sync by hand with `i18n/routing.ts`:
 * `drizzle-kit` loads this file without the `@/` alias, and a Postgres enum
 * needs a literal list.
 */
export const localeEnum = pgEnum('locale', ['en', 'bg']);

/**
 * Mirror of the Clerk account, so other tables can point at a local row with
 * a foreign key. Clerk stays the source of truth for identity.
 */
export const users = pgTable('users', {
  id: uuid().primaryKey().defaultRandom(),
  clerkUserId: text('clerk_user_id').notNull().unique(),
  email: text().notNull(),
  displayName: text('display_name').notNull(),
  locale: localeEnum().notNull().default('en'),
  /**
   * The `updated_at` of the Clerk snapshot this row was last written from.
   * Webhooks can arrive late and out of order, so an older snapshot must not
   * overwrite a newer one. Kept apart from `updated_at` (when we wrote the
   * row). The epoch default means "version unknown": any Clerk event wins.
   */
  clerkUpdatedAt: timestamp('clerk_updated_at', { withTimezone: true })
    .notNull()
    .default(sql`'epoch'`),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type UserRow = typeof users.$inferSelect;
export type NewUserRow = typeof users.$inferInsert;

/**
 * Tombstones for deleted Clerk users: only the id and when, no personal data.
 * Clerk can deliver events late and out of order, so a delayed `user.updated`
 * must not bring a deleted user back. Clerk ids are never reused, so a
 * tombstone can stay forever.
 */
export const deletedUsers = pgTable('deleted_users', {
  clerkUserId: text('clerk_user_id').primaryKey(),
  deletedAt: timestamp('deleted_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/**
 * A recipe in a user's library. The full schema.org `Recipe` is kept in
 * `data` (so it stays compatible with other tools); the other columns are
 * copies for lists and filters. The recipe form writes both in one
 * transaction so they cannot drift apart.
 */
export const recipes = pgTable(
  'recipes',
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    data: jsonb().$type<WithContext<Recipe>>().notNull(),
    name: text().notNull(),
    /** The language the recipe is written in (one per recipe). */
    language: localeEnum().notNull(),
    prepMinutes: integer('prep_minutes'),
    cookMinutes: integer('cook_minutes'),
    totalMinutes: integer('total_minutes'),
    /**
     * The owner marked the recipe as a favorite. A plain column is enough
     * while only the owner's own recipes can be favorites; a friend's shared
     * recipe (M8) would need its own table.
     */
    isFavorite: boolean('is_favorite').notNull().default(false),
    /**
     * The cuisine as the author wrote it, or null. A copy of
     * `data.recipeCuisine` for the library filter; compared without regard to
     * case until cuisines get a controlled vocabulary (see the roadmap).
     */
    /**
     * The Cloudinary public id of the recipe's photo, or null. The address is
     * made from it (`lib/images/cloudinary-url.ts`); the same address is also
     * in `data.image` for other tools that read the JSON-LD.
     */
    imagePublicId: text('image_public_id'),
    /**
     * The recipe's source link in the comparable form of
     * `normalizeSourceUrl`, or null. It lets the importer tell that a page is
     * already in the library; the link as written is `data.isBasedOn`.
     */
    sourceUrl: text('source_url'),
    cuisine: text(),
    /** The diets the recipe is suitable for; a copy of `data.suitableForDiet`. */
    diets: text().array().$type<Diet[]>().notNull().default([]),
    /** The equipment the recipe needs; a copy of `data.tool`. */
    equipment: text().array().$type<EquipmentKey[]>().notNull().default([]),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  table => [
    // Every list query is "this user's recipes, newest first".
    index('recipes_user_id_created_at_idx').on(table.userId, table.createdAt),
    // "Is this page already in the user's library?" (the importer).
    index('recipes_user_id_source_url_idx').on(table.userId, table.sourceUrl),
  ]
);

/**
 * The canonical ingredients ("olive-oil"). One row per ingredient; what it is
 * called in each language lives in `ingredient_names`.
 */
export const ingredients = pgTable('ingredients', {
  id: uuid().primaryKey().defaultRandom(),
  /** A stable slug, used by the seed to find the row again. */
  key: text().notNull().unique(),
  /** One of `INGREDIENT_CATEGORIES` (`lib/ingredients/seed-meta.ts`). */
  category: text().notNull().default('other'),
  /** Assumed to be on hand in most kitchens (salt, water, oil, ...). */
  isStaple: boolean('is_staple').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/**
 * The spellings of an ingredient, per language, normalized (lower case, no
 * punctuation). `seed` rows come from the starter list; `user` rows are
 * corrections, and the seed never overwrites them.
 */
export const ingredientNames = pgTable(
  'ingredient_names',
  {
    id: uuid().primaryKey().defaultRandom(),
    ingredientId: uuid('ingredient_id')
      .notNull()
      .references(() => ingredients.id, { onDelete: 'cascade' }),
    locale: localeEnum().notNull(),
    name: text().notNull(),
    source: text({ enum: ['seed', 'user'] })
      .notNull()
      .default('seed'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  table => [
    // A spelling means one ingredient within a language.
    unique('ingredient_names_locale_name_unique').on(table.locale, table.name),
    index('ingredient_names_ingredient_id_idx').on(table.ingredientId),
  ]
);

/**
 * The ingredient lines of a recipe, in order. `original_text` is what the
 * author wrote and is always kept; the other columns are what we read from it
 * (see `lib/ingredients/parse-ingredient.ts`). `name` is null until the line
 * has been parsed, which is how the backfill finds the rows still to do.
 */
export const recipeIngredients = pgTable(
  'recipe_ingredients',
  {
    recipeId: uuid('recipe_id')
      .notNull()
      .references(() => recipes.id, { onDelete: 'cascade' }),
    position: integer().notNull(),
    originalText: text('original_text').notNull(),
    quantity: numeric({ precision: 10, scale: 3, mode: 'number' }),
    quantityMax: numeric('quantity_max', {
      precision: 10,
      scale: 3,
      mode: 'number',
    }),
    unit: text(),
    name: text(),
    note: text(),
    optional: boolean().notNull().default(false),
    ingredientId: uuid('ingredient_id').references(() => ingredients.id, {
      onDelete: 'set null',
    }),
  },
  table => [
    primaryKey({ columns: [table.recipeId, table.position] }),
    index('recipe_ingredients_ingredient_id_idx').on(table.ingredientId),
  ]
);

/** Where a storage item is kept. */
export { STORAGE_LOCATIONS, type StorageLocation };

/**
 * What the user has in the fridge, the pantry or the freezer. `name` is what
 * the user wrote or picked; `ingredient_id` is set when the name matches the
 * dictionary, and stays null otherwise. Every query scopes by `user_id`.
 */
export const storageItems = pgTable(
  'storage_items',
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    location: text({ enum: STORAGE_LOCATIONS }).notNull(),
    ingredientId: uuid('ingredient_id').references(() => ingredients.id, {
      onDelete: 'set null',
    }),
    name: text().notNull(),
    quantity: numeric({ precision: 10, scale: 3, mode: 'number' }),
    unit: text(),
    /** A calendar date (`YYYY-MM-DD`), read as text so no time zone applies. */
    expiresOn: date('expires_on', { mode: 'string' }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  table => [
    index('storage_items_user_location_idx').on(table.userId, table.location),
    index('storage_items_ingredient_id_idx').on(table.ingredientId),
  ]
);

export type StorageItemRow = typeof storageItems.$inferSelect;

/**
 * The equipment a user has: a standard item (`key`) or one the user named
 * (`custom_name`), never both. Every query scopes by `user_id`.
 */
export const userEquipment = pgTable(
  'user_equipment',
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    key: text().$type<EquipmentKey>(),
    customName: text('custom_name'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  table => [
    unique('user_equipment_user_key_unique').on(table.userId, table.key),
    unique('user_equipment_user_name_unique').on(
      table.userId,
      table.customName
    ),
  ]
);

export type RecipeRow = typeof recipes.$inferSelect;

/**
 * Products read from Open Food Facts, so that a barcode is asked for once.
 * Public data, shared by all users.
 */
export const barcodeProducts = pgTable('barcode_products', {
  barcode: text().primaryKey(),
  name: text().notNull(),
  nameEn: text('name_en'),
  nameBg: text('name_bg'),
  quantity: numeric({ precision: 10, scale: 3, mode: 'number' }),
  unit: text(),
  categories: text().array().notNull().default([]),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/** What a user saved for a barcode. Every query scopes by `user_id`. */
export const userBarcodeItems = pgTable(
  'user_barcode_items',
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    barcode: text().notNull(),
    name: text().notNull(),
    quantity: numeric({ precision: 10, scale: 3, mode: 'number' }),
    unit: text(),
    ingredientId: uuid('ingredient_id').references(() => ingredients.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  table => [
    unique('user_barcode_items_user_barcode_unique').on(
      table.userId,
      table.barcode
    ),
  ]
);

/**
 * The preferences of one user; every field is optional. Diets and allergies
 * say something about health and belief: read and write them only for the
 * signed-in user.
 */
export const profiles = pgTable('profiles', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  diets: text().array().$type<ProfileDiet[]>().notNull().default([]),
  allergies: text().array().$type<Allergen[]>().notNull().default([]),
  likedIngredientIds: uuid('liked_ingredient_ids')
    .array()
    .notNull()
    .default([]),
  dislikedIngredientIds: uuid('disliked_ingredient_ids')
    .array()
    .notNull()
    .default([]),
  /** Ingredients that must never appear. */
  excludedIngredientIds: uuid('excluded_ingredient_ids')
    .array()
    .notNull()
    .default([]),
  likedCuisines: text('liked_cuisines').array().notNull().default([]),
  avoidedMethods: text('avoided_methods')
    .array()
    .$type<CookingMethod[]>()
    .notNull()
    .default([]),
  preferredMethods: text('preferred_methods')
    .array()
    .$type<CookingMethod[]>()
    .notNull()
    .default([]),
  spiceLevel: text('spice_level').$type<SpiceLevel>(),
  skillLevel: text('skill_level').$type<SkillLevel>(),
  unitSystem: text('unit_system').$type<UnitSystem>(),
  maxPrepMinutes: integer('max_prep_minutes'),
  maxTotalMinutes: integer('max_total_minutes'),
  householdSize: integer('household_size'),
  defaultServings: integer('default_servings'),
  calorieGoal: integer('calorie_goal'),
  proteinGoalG: integer('protein_goal_g'),
  carbGoalG: integer('carb_goal_g'),
  fatGoalG: integer('fat_goal_g'),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});
