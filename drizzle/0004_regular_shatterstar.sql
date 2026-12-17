CREATE TYPE "public"."group_kind" AS ENUM('trip', 'chapter');--> statement-breakpoint
ALTER TABLE "trip" DROP CONSTRAINT "trip_dates_in_order";--> statement-breakpoint
ALTER TABLE "trip" ALTER COLUMN "end_date" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "transaction" ADD COLUMN "chapter_id" text;--> statement-breakpoint
ALTER TABLE "trip" ADD COLUMN "kind" "group_kind" DEFAULT 'trip' NOT NULL;--> statement-breakpoint
ALTER TABLE "transaction" ADD CONSTRAINT "transaction_chapter_id_trip_id_fk" FOREIGN KEY ("chapter_id") REFERENCES "public"."trip"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trip" ADD CONSTRAINT "trip_has_end" CHECK ("trip"."kind" = 'chapter' or "trip"."end_date" is not null);--> statement-breakpoint
ALTER TABLE "trip" ADD CONSTRAINT "trip_dates_in_order" CHECK ("trip"."end_date" is null or "trip"."end_date" >= "trip"."start_date");