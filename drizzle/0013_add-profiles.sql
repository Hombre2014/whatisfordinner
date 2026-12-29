CREATE TABLE "profiles" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"diets" text[] DEFAULT '{}' NOT NULL,
	"allergies" text[] DEFAULT '{}' NOT NULL,
	"liked_ingredient_ids" uuid[] DEFAULT '{}' NOT NULL,
	"disliked_ingredient_ids" uuid[] DEFAULT '{}' NOT NULL,
	"excluded_ingredient_ids" uuid[] DEFAULT '{}' NOT NULL,
	"liked_cuisines" text[] DEFAULT '{}' NOT NULL,
	"avoided_methods" text[] DEFAULT '{}' NOT NULL,
	"preferred_methods" text[] DEFAULT '{}' NOT NULL,
	"spice_level" text,
	"skill_level" text,
	"unit_system" text,
	"max_prep_minutes" integer,
	"max_total_minutes" integer,
	"household_size" integer,
	"default_servings" integer,
	"calorie_goal" integer,
	"protein_goal_g" integer,
	"carb_goal_g" integer,
	"fat_goal_g" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;