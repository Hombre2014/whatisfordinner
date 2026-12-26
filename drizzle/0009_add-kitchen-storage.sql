CREATE TABLE "storage_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"location" text NOT NULL,
	"ingredient_id" uuid,
	"name" text NOT NULL,
	"quantity" numeric(10, 3),
	"unit" text,
	"expires_on" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ingredients" ADD COLUMN "category" text DEFAULT 'other' NOT NULL;--> statement-breakpoint
ALTER TABLE "ingredients" ADD COLUMN "is_staple" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "storage_items" ADD CONSTRAINT "storage_items_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "storage_items" ADD CONSTRAINT "storage_items_ingredient_id_ingredients_id_fk" FOREIGN KEY ("ingredient_id") REFERENCES "public"."ingredients"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "storage_items_user_location_idx" ON "storage_items" USING btree ("user_id","location");--> statement-breakpoint
CREATE INDEX "storage_items_ingredient_id_idx" ON "storage_items" USING btree ("ingredient_id");