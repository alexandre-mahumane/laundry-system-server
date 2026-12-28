CREATE TABLE "sms_packs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(100) NOT NULL,
	"quantity" integer NOT NULL,
	"price" numeric(10, 2) NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sms_purchases" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"admin_id" uuid NOT NULL,
	"pack_id" uuid NOT NULL,
	"quantity" integer NOT NULL,
	"amount" numeric(10, 2) NOT NULL,
	"method" "payment_method" NOT NULL,
	"reference" varchar(100),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "sms_purchases" ADD CONSTRAINT "sms_purchases_admin_id_users_id_fk" FOREIGN KEY ("admin_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sms_purchases" ADD CONSTRAINT "sms_purchases_pack_id_sms_packs_id_fk" FOREIGN KEY ("pack_id") REFERENCES "public"."sms_packs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
INSERT INTO "sms_packs" ("name", "quantity", "price") VALUES
  ('50 SMS', 50, 200),
  ('100 SMS', 100, 350),
  ('250 SMS', 250, 750),
  ('500 SMS', 500, 1250);