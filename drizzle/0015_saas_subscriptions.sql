-- Colunas criadas com "drizzle-kit push" que não existiam em nenhuma migração.
DO $$ BEGIN CREATE TYPE "public"."laundry_status" AS ENUM('active', 'inactive'); EXCEPTION WHEN duplicate_object THEN null; END $$;--> statement-breakpoint
ALTER TABLE "laundry" ADD COLUMN IF NOT EXISTS "status" "laundry_status" DEFAULT 'active';--> statement-breakpoint
-- As tabelas de SMS foram criadas com "drizzle-kit push" e não existiam em nenhuma migração.
CREATE TABLE IF NOT EXISTS "sms_wallet_customer" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"admin_id" uuid NOT NULL REFERENCES "users"("id"),
	"total_balance" integer DEFAULT 0 NOT NULL
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "sms_allocation" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"wallet_id" uuid NOT NULL REFERENCES "sms_wallet_customer"("id"),
	"company_id" uuid NOT NULL REFERENCES "laundry"("id"),
	"sms_allocated" integer DEFAULT 0 NOT NULL,
	"sms_consumed" integer DEFAULT 0 NOT NULL
);--> statement-breakpoint
CREATE TYPE "public"."payment_method" AS ENUM('mpesa', 'emola', 'mkesh', 'bank_transfer', 'cash', 'other');--> statement-breakpoint
CREATE TYPE "public"."subscription_status" AS ENUM('trial', 'active', 'expired', 'cancelled');--> statement-breakpoint
ALTER TYPE "public"."order_status" ADD VALUE 'cancelled';--> statement-breakpoint
CREATE TABLE "subscription_payments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"subscription_id" uuid NOT NULL,
	"plan_id" uuid NOT NULL,
	"amount" numeric(10, 2) NOT NULL,
	"months" integer NOT NULL,
	"method" "payment_method" NOT NULL,
	"reference" varchar(100),
	"notes" text,
	"period_start" timestamp with time zone NOT NULL,
	"period_end" timestamp with time zone NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "subscription_plans" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(100) NOT NULL,
	"description" text,
	"monthly_price" numeric(10, 2) NOT NULL,
	"max_laundries" integer NOT NULL,
	"max_operators" integer NOT NULL,
	"sms_per_month" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "subscription_plans_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "subscriptions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"admin_id" uuid NOT NULL,
	"plan_id" uuid NOT NULL,
	"status" "subscription_status" DEFAULT 'trial' NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"last_reminder_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "subscriptions_admin_id_unique" UNIQUE("admin_id")
);
--> statement-breakpoint
ALTER TABLE "clients" DROP CONSTRAINT IF EXISTS "clients_email_unique";--> statement-breakpoint
-- O mesmo cliente pode usar várias lavandarias: o telefone só é único dentro de cada lavandaria (validado na API)
ALTER TABLE "clients" DROP CONSTRAINT IF EXISTS "clients_phone_unique";--> statement-breakpoint
ALTER TABLE "clients" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone USING "created_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "clients" ALTER COLUMN "created_at" SET DEFAULT now();--> statement-breakpoint
UPDATE "clients" SET "created_at" = now() WHERE "created_at" IS NULL;--> statement-breakpoint
ALTER TABLE "clients" ALTER COLUMN "created_at" SET NOT NULL;--> statement-breakpoint
UPDATE "laundry" SET "has_billing" = false WHERE "has_billing" IS NULL;--> statement-breakpoint
ALTER TABLE "laundry" ALTER COLUMN "has_billing" SET NOT NULL;--> statement-breakpoint
UPDATE "laundry" SET "has_email_service" = false WHERE "has_email_service" IS NULL;--> statement-breakpoint
ALTER TABLE "laundry" ALTER COLUMN "has_email_service" SET NOT NULL;--> statement-breakpoint
UPDATE "laundry" SET "has_sms_service" = false WHERE "has_sms_service" IS NULL;--> statement-breakpoint
ALTER TABLE "laundry" ALTER COLUMN "has_sms_service" SET NOT NULL;--> statement-breakpoint
UPDATE "laundry" SET "is_deleted" = false WHERE "is_deleted" IS NULL;--> statement-breakpoint
ALTER TABLE "laundry" ALTER COLUMN "is_deleted" SET NOT NULL;--> statement-breakpoint
UPDATE "laundry" SET "status" = 'active' WHERE "status" IS NULL;--> statement-breakpoint
ALTER TABLE "laundry" ALTER COLUMN "status" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "laundry" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone USING "created_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "laundry" ALTER COLUMN "created_at" SET DEFAULT now();--> statement-breakpoint
UPDATE "laundry" SET "created_at" = now() WHERE "created_at" IS NULL;--> statement-breakpoint
ALTER TABLE "laundry" ALTER COLUMN "created_at" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "laundry" ALTER COLUMN "updated_at" SET DATA TYPE timestamp with time zone USING "updated_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "laundry" ALTER COLUMN "updated_at" SET DEFAULT now();--> statement-breakpoint
UPDATE "laundry" SET "updated_at" = now() WHERE "updated_at" IS NULL;--> statement-breakpoint
ALTER TABLE "laundry" ALTER COLUMN "updated_at" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "laundry_service" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone USING "created_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "laundry_service" ALTER COLUMN "created_at" SET DEFAULT now();--> statement-breakpoint
UPDATE "laundry_service" SET "created_at" = now() WHERE "created_at" IS NULL;--> statement-breakpoint
ALTER TABLE "laundry_service" ALTER COLUMN "created_at" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "order_service" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone USING "created_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "order_service" ALTER COLUMN "created_at" SET DEFAULT now();--> statement-breakpoint
UPDATE "order_service" SET "created_at" = now() WHERE "created_at" IS NULL;--> statement-breakpoint
ALTER TABLE "order_service" ALTER COLUMN "created_at" SET NOT NULL;--> statement-breakpoint
UPDATE "orders" SET "status" = 'in_processing' WHERE "status" IS NULL;--> statement-breakpoint
ALTER TABLE "orders" ALTER COLUMN "status" SET NOT NULL;--> statement-breakpoint
UPDATE "orders" SET "payment_status" = 'not_paid' WHERE "payment_status" IS NULL;--> statement-breakpoint
ALTER TABLE "orders" ALTER COLUMN "payment_status" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ALTER COLUMN "order_date" SET DATA TYPE timestamp with time zone USING "order_date" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "orders" ALTER COLUMN "order_date" SET DEFAULT now();--> statement-breakpoint
UPDATE "orders" SET "order_date" = now() WHERE "order_date" IS NULL;--> statement-breakpoint
ALTER TABLE "orders" ALTER COLUMN "order_date" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ALTER COLUMN "updated_at" SET DATA TYPE timestamp with time zone USING "updated_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "orders" ALTER COLUMN "updated_at" SET DEFAULT now();--> statement-breakpoint
UPDATE "orders" SET "updated_at" = now() WHERE "updated_at" IS NULL;--> statement-breakpoint
ALTER TABLE "orders" ALTER COLUMN "updated_at" SET NOT NULL;--> statement-breakpoint
UPDATE "users" SET "status" = 'active' WHERE "status" IS NULL;--> statement-breakpoint
ALTER TABLE "users" ALTER COLUMN "status" SET NOT NULL;--> statement-breakpoint
UPDATE "users" SET "admin_type" = 'none' WHERE "admin_type" IS NULL;--> statement-breakpoint
ALTER TABLE "users" ALTER COLUMN "admin_type" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "laundry" ADD COLUMN IF NOT EXISTS "order_seq" integer DEFAULT 999 NOT NULL;--> statement-breakpoint
ALTER TABLE "laundry_service" ADD COLUMN IF NOT EXISTS "is_active" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "order_service" ADD COLUMN IF NOT EXISTS "total" numeric(10, 2);--> statement-breakpoint
UPDATE "order_service" SET "quantity" = 1 WHERE "quantity" IS NULL OR "quantity" <= 0;--> statement-breakpoint
UPDATE "order_service" os SET "price" = ls."price" FROM "laundry_service" ls WHERE ls."id" = os."service_id" AND os."price" IS NULL;--> statement-breakpoint
UPDATE "order_service" SET "total" = "price", "price" = ROUND("price" / "quantity", 2);--> statement-breakpoint
ALTER TABLE "order_service" ALTER COLUMN "total" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "paid_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "ready_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "delivered_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "cancelled_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "subscription_payments" ADD CONSTRAINT "subscription_payments_subscription_id_subscriptions_id_fk" FOREIGN KEY ("subscription_id") REFERENCES "public"."subscriptions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscription_payments" ADD CONSTRAINT "subscription_payments_plan_id_subscription_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."subscription_plans"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscription_payments" ADD CONSTRAINT "subscription_payments_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_admin_id_users_id_fk" FOREIGN KEY ("admin_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_plan_id_subscription_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."subscription_plans"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "clients" ADD CONSTRAINT "clients_laundry_id_laundry_id_fk" FOREIGN KEY ("laundry_id") REFERENCES "public"."laundry"("id") ON DELETE no action ON UPDATE no action NOT VALID; EXCEPTION WHEN duplicate_object OR duplicate_table THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "laundry" ADD CONSTRAINT "laundry_admin_id_users_id_fk" FOREIGN KEY ("admin_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action NOT VALID; EXCEPTION WHEN duplicate_object OR duplicate_table THEN NULL; END $$;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "clients_laundry_phone_idx" ON "clients" USING btree ("laundry_id","phone");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "laundry_service_laundry_idx" ON "laundry_service" USING btree ("laundry_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "order_service_order_idx" ON "order_service" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "orders_laundry_date_idx" ON "orders" USING btree ("laundry_id","order_date");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "orders_laundry_paid_idx" ON "orders" USING btree ("laundry_id","paid_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "orders_client_idx" ON "orders" USING btree ("client_id");--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "sms_allocation" ADD CONSTRAINT "sms_allocation_company_id_unique" UNIQUE("company_id"); EXCEPTION WHEN duplicate_object OR duplicate_table THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "sms_wallet_customer" ADD CONSTRAINT "sms_wallet_customer_admin_id_unique" UNIQUE("admin_id"); EXCEPTION WHEN duplicate_object OR duplicate_table THEN NULL; END $$;--> statement-breakpoint
-- ===== Preenchimento de dados existentes =====
UPDATE "orders" SET "paid_at" = "updated_at" WHERE "payment_status" = 'paid' AND "paid_at" IS NULL;--> statement-breakpoint
UPDATE "orders" SET "ready_at" = "updated_at" WHERE "status" IN ('ready', 'delivered') AND "ready_at" IS NULL;--> statement-breakpoint
UPDATE "orders" SET "delivered_at" = "updated_at" WHERE "status" = 'delivered' AND "delivered_at" IS NULL;--> statement-breakpoint
UPDATE "laundry" l SET "order_seq" = GREATEST(
  999 + (SELECT COUNT(*) FROM "orders" o WHERE o."laundry_id" = l."id"),
  COALESCE((SELECT MAX(NULLIF(regexp_replace(o."order_number", '\D', '', 'g'), '')::int) FROM "orders" o WHERE o."laundry_id" = l."id"), 999)
);--> statement-breakpoint
UPDATE "clients" SET "phone" = regexp_replace("phone", '\D', '', 'g');--> statement-breakpoint
UPDATE "clients" SET "phone" = substring("phone" from 4) WHERE length("phone") = 12 AND "phone" LIKE '258%';--> statement-breakpoint
INSERT INTO "subscription_plans" ("name", "description", "monthly_price", "max_laundries", "max_operators", "sms_per_month") VALUES
  ('Básico', 'Uma lavandaria, ideal para começar', 1500, 1, 3, 50),
  ('Profissional', 'Até 3 lavandarias com relatórios consolidados', 3500, 3, 10, 200),
  ('Empresarial', 'Rede de lavandarias sem limites práticos', 7500, 20, 100, 500)
ON CONFLICT ("name") DO NOTHING;--> statement-breakpoint
INSERT INTO "subscriptions" ("admin_id", "plan_id", "status", "started_at", "expires_at")
SELECT u."id",
  (SELECT p."id" FROM "subscription_plans" p WHERE p."name" = CASE WHEN u."admin_type" = 'multi' THEN 'Profissional' ELSE 'Básico' END),
  'trial', now(), now() + interval '30 days'
FROM "users" u
WHERE u."role" = 'admin'
ON CONFLICT ("admin_id") DO NOTHING;