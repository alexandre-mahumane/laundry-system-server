CREATE TABLE "subscription_quotes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"number" varchar(30) NOT NULL,
	"admin_id" uuid NOT NULL,
	"plan_id" uuid NOT NULL,
	"months" integer NOT NULL,
	"amount" numeric(10, 2) NOT NULL,
	"vat_rate" numeric(5, 2) DEFAULT 0 NOT NULL,
	"valid_until" timestamp with time zone NOT NULL,
	"notes" text,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "subscription_quotes_number_unique" UNIQUE("number")
);
--> statement-breakpoint
ALTER TABLE "subscription_payments" ADD COLUMN "invoice_number" varchar(30);--> statement-breakpoint
ALTER TABLE "subscription_payments" ADD COLUMN "vat_rate" numeric(5, 2) DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "subscription_quotes" ADD CONSTRAINT "subscription_quotes_admin_id_users_id_fk" FOREIGN KEY ("admin_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscription_quotes" ADD CONSTRAINT "subscription_quotes_plan_id_subscription_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."subscription_plans"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscription_quotes" ADD CONSTRAINT "subscription_quotes_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscription_payments" ADD CONSTRAINT "subscription_payments_invoice_number_unique" UNIQUE("invoice_number");--> statement-breakpoint
CREATE SEQUENCE IF NOT EXISTS "subscription_invoice_seq";--> statement-breakpoint
CREATE SEQUENCE IF NOT EXISTS "subscription_quote_seq";--> statement-breakpoint
-- Pagamentos antigos recebem fatura com a mesma ordem dos recibos (sem IVA, que não era discriminado)
WITH numbered AS (
  SELECT "id", "created_at", row_number() OVER (ORDER BY "created_at", "id") AS n FROM "subscription_payments"
)
UPDATE "subscription_payments" sp
SET "invoice_number" = 'FT-' || to_char(numbered."created_at" AT TIME ZONE 'Africa/Maputo', 'YYYY') || '-' || lpad(numbered.n::text, 4, '0')
FROM numbered WHERE numbered."id" = sp."id";--> statement-breakpoint
SELECT setval('subscription_invoice_seq', GREATEST((SELECT COUNT(*) FROM "subscription_payments"), 1), (SELECT COUNT(*) > 0 FROM "subscription_payments"));
