CREATE TYPE "public"."ingest_status" AS ENUM('added', 'waiting');--> statement-breakpoint
CREATE TABLE "ingest_card" (
	"user_id" text NOT NULL,
	"card" text NOT NULL,
	"account_id" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "ingest_card_user_id_card_pk" PRIMARY KEY("user_id","card")
);
--> statement-breakpoint
ALTER TABLE "ingest_card" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "ingest_event" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"source" text NOT NULL,
	"card" text NOT NULL,
	"merchant" text NOT NULL,
	"cents" integer NOT NULL,
	"date" date NOT NULL,
	"status" "ingest_status" NOT NULL,
	"transaction_id" text,
	"raw" jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "ingest_event_cents_nonzero" CHECK ("ingest_event"."cents" <> 0)
);
--> statement-breakpoint
ALTER TABLE "ingest_event" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "ingest_token" (
	"user_id" text PRIMARY KEY NOT NULL,
	"token_hash" text NOT NULL,
	"hint" text NOT NULL,
	"last_event_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "ingest_token_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
ALTER TABLE "ingest_token" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "transaction" DROP CONSTRAINT "expense_has_category";--> statement-breakpoint
ALTER TABLE "transaction" ADD COLUMN "needs_review" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "ingest_card" ADD CONSTRAINT "ingest_card_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ingest_card" ADD CONSTRAINT "ingest_card_account_id_money_account_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."money_account"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ingest_event" ADD CONSTRAINT "ingest_event_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ingest_event" ADD CONSTRAINT "ingest_event_transaction_id_transaction_id_fk" FOREIGN KEY ("transaction_id") REFERENCES "public"."transaction"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ingest_token" ADD CONSTRAINT "ingest_token_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ingest_event_user_created" ON "ingest_event" USING btree ("user_id","created_at");--> statement-breakpoint
ALTER TABLE "transaction" ADD CONSTRAINT "expense_has_category" CHECK ("transaction"."type" <> 'expense' or "transaction"."category_id" is not null or "transaction"."needs_review");