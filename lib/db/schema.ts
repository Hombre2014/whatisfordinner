import { pgEnum, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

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
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type UserRow = typeof users.$inferSelect;
export type NewUserRow = typeof users.$inferInsert;
