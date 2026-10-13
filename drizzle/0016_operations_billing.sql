CREATE TYPE "public"."expense_category" AS ENUM('detergents', 'water', 'electricity', 'rent', 'salaries', 'maintenance', 'transport', 'other');--> statement-breakpoint
CREATE TYPE "public"."order_payment_method" AS ENUM('cash', 'mpesa', 'emola', 'mkesh', 'card', 'bank_transfer', 'other');--> statement-breakpoint
ALTER TYPE "public"."payment_status" ADD VALUE 'partial' BEFORE 'paid';--> statement-breakpoint
CREATE TABLE "password_resets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"code_hash" text NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cash_closings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"laundry_id" uuid NOT NULL,
	"closing_date" date NOT NULL,
	"expected_cash" numeric(10, 2) NOT NULL,
	"counted_cash" numeric(10, 2) NOT NULL,
	"difference" numeric(10, 2) NOT NULL,
	"notes" text,
	"closed_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "expenses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"laundry_id" uuid NOT NULL,
	"category" "expense_category" NOT NULL,
	"amount" numeric(10, 2) NOT NULL,
	"description" varchar(255),
	"paid_from_cash" boolean DEFAULT false NOT NULL,
	"expense_date" date NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "invoices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"laundry_id" uuid NOT NULL,
	"order_id" uuid NOT NULL,
	"number" varchar(30) NOT NULL,
	"client_name" varchar(100) NOT NULL,
	"client_nuit" varchar(20),
	"client_phone" varchar(15),
	"vat_rate" numeric(5, 2) NOT NULL,
	"subtotal" numeric(10, 2) NOT NULL,
	"vat" numeric(10, 2) NOT NULL,
	"total" numeric(10, 2) NOT NULL,
	"issued_by" uuid,
	"issued_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "invoices_order_id_unique" UNIQUE("order_id")
);
--> statement-breakpoint
CREATE TABLE "order_events" (
	"id" serial PRIMARY KEY NOT NULL,
	"order_id" uuid NOT NULL,
	"user_id" uuid,
	"type" varchar(40) NOT NULL,
	"details" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "order_payments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"laundry_id" uuid NOT NULL,
	"amount" numeric(10, 2) NOT NULL,
	"method" "order_payment_method" NOT NULL,
	"reference" varchar(100),
	"received_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"voided_at" timestamp with time zone,
	"voided_by" uuid
);
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "password_changed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "clients" ADD COLUMN "nuit" varchar(20);--> statement-breakpoint
ALTER TABLE "laundry" ADD COLUMN "nuit" varchar(20);--> statement-breakpoint
ALTER TABLE "laundry" ADD COLUMN "vat_rate" numeric(5, 2) DEFAULT 16 NOT NULL;--> statement-breakpoint
ALTER TABLE "laundry" ADD COLUMN "invoice_seq" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "laundry" ADD COLUMN "invoice_year" integer;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "paid_amount" numeric(10, 2) DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "due_date" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "piece_count" integer;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "damage_notes" text;--> statement-breakpoint
ALTER TABLE "subscription_payments" ADD COLUMN "receipt_number" varchar(30);--> statement-breakpoint
ALTER TABLE "password_resets" ADD CONSTRAINT "password_resets_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cash_closings" ADD CONSTRAINT "cash_closings_laundry_id_laundry_id_fk" FOREIGN KEY ("laundry_id") REFERENCES "public"."laundry"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cash_closings" ADD CONSTRAINT "cash_closings_closed_by_users_id_fk" FOREIGN KEY ("closed_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_laundry_id_laundry_id_fk" FOREIGN KEY ("laundry_id") REFERENCES "public"."laundry"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_laundry_id_laundry_id_fk" FOREIGN KEY ("laundry_id") REFERENCES "public"."laundry"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_issued_by_users_id_fk" FOREIGN KEY ("issued_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_events" ADD CONSTRAINT "order_events_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_events" ADD CONSTRAINT "order_events_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_payments" ADD CONSTRAINT "order_payments_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_payments" ADD CONSTRAINT "order_payments_laundry_id_laundry_id_fk" FOREIGN KEY ("laundry_id") REFERENCES "public"."laundry"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_payments" ADD CONSTRAINT "order_payments_received_by_users_id_fk" FOREIGN KEY ("received_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_payments" ADD CONSTRAINT "order_payments_voided_by_users_id_fk" FOREIGN KEY ("voided_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "cash_closings_laundry_date_idx" ON "cash_closings" USING btree ("laundry_id","closing_date");--> statement-breakpoint
CREATE INDEX "expenses_laundry_date_idx" ON "expenses" USING btree ("laundry_id","expense_date");--> statement-breakpoint
CREATE UNIQUE INDEX "invoices_laundry_number_idx" ON "invoices" USING btree ("laundry_id","number");--> statement-breakpoint
CREATE INDEX "order_events_order_idx" ON "order_events" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "order_payments_order_idx" ON "order_payments" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "order_payments_laundry_date_idx" ON "order_payments" USING btree ("laundry_id","created_at");--> statement-breakpoint
ALTER TABLE "subscription_payments" ADD CONSTRAINT "subscription_payments_receipt_number_unique" UNIQUE("receipt_number");--> statement-breakpoint
-- ===== Preenchimento de dados existentes =====
-- Pedidos já pagos passam a ter um pagamento registado (método desconhecido = "other")
INSERT INTO "order_payments" ("order_id", "laundry_id", "amount", "method", "received_by", "created_at")
SELECT o."id", o."laundry_id", o."value", 'other', o."operator_id", COALESCE(o."paid_at", o."updated_at")
FROM "orders" o
WHERE o."payment_status" = 'paid' AND o."value" > 0;--> statement-breakpoint
UPDATE "orders" SET "paid_amount" = "value" WHERE "payment_status" = 'paid';--> statement-breakpoint
INSERT INTO "order_events" ("order_id", "user_id", "type", "details", "created_at")
SELECT o."id", o."operator_id", 'created', jsonb_build_object('value', o."value", 'imported', true), o."order_date" FROM "orders" o;--> statement-breakpoint
CREATE SEQUENCE IF NOT EXISTS "subscription_receipt_seq";--> statement-breakpoint
WITH numbered AS (
  SELECT "id", "created_at", row_number() OVER (ORDER BY "created_at", "id") AS n FROM "subscription_payments"
)
UPDATE "subscription_payments" sp
SET "receipt_number" = 'REC-' || to_char(numbered."created_at" AT TIME ZONE 'Africa/Maputo', 'YYYY') || '-' || lpad(numbered.n::text, 4, '0')
FROM numbered WHERE numbered."id" = sp."id";--> statement-breakpoint
SELECT setval('subscription_receipt_seq', GREATEST((SELECT COUNT(*) FROM "subscription_payments"), 1), (SELECT COUNT(*) > 0 FROM "subscription_payments"));
