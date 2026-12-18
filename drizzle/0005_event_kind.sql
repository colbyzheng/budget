-- Trips are now Events (Colby, Dec 17). Rename the enum value in place: existing rows and the
-- trip_has_end check keep working. (drizzle-kit's default drops and recreates the type, which fails on them.)
ALTER TYPE "public"."group_kind" RENAME VALUE 'trip' TO 'event';--> statement-breakpoint
ALTER TABLE "trip" ALTER COLUMN "kind" SET DEFAULT 'event';
