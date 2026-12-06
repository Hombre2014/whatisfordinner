ALTER TABLE "recipes" ADD COLUMN "source_url" text;--> statement-breakpoint
CREATE INDEX "recipes_user_id_source_url_idx" ON "recipes" USING btree ("user_id","source_url");