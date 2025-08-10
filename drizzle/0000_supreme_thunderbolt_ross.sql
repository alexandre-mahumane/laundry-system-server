CREATE TYPE "public"."order_status" AS ENUM('in_processing', 'ready', 'delivered');--> statement-breakpoint
CREATE TYPE "public"."payment_status" AS ENUM('not_paid', 'paid');--> statement-breakpoint
CREATE TYPE "public"."admin_type" AS ENUM('single', 'multi', 'none');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('admin', 'operator', 'staff');--> statement-breakpoint
CREATE TYPE "public"."user_status" AS ENUM('active', 'inactive');--> statement-breakpoint
CREATE TABLE "addons" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar NOT NULL,
	"price" numeric(10, 2) NOT NULL,
	CONSTRAINT "addons_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "clients" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(100) NOT NULL,
	"phone" varchar(15) NOT NULL,
	"email" varchar(155),
	"laundry_id" uuid NOT NULL,
	"operator_id" uuid NOT NULL,
	"created_at" timestamp DEFAULT now(),
	CONSTRAINT "clients_phone_unique" UNIQUE("phone"),
	CONSTRAINT "clients_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "laundry" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(100) NOT NULL,
	"email" varchar(155),
	"phone" varchar(15) NOT NULL,
	"admin_id" uuid NOT NULL,
	"location" varchar(255) NOT NULL,
	"has_billing" boolean DEFAULT false,
	"has_email_service" boolean DEFAULT false,
	"has_sms_service" boolean DEFAULT false,
	"is_deleted" boolean DEFAULT false,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now(),
	CONSTRAINT "laundry_phone_unique" UNIQUE("phone")
);
--> statement-breakpoint
CREATE TABLE "laundry_service" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar NOT NULL,
	"price" numeric(10, 2) NOT NULL,
	"laundry_id" uuid NOT NULL,
	"description" text,
	CONSTRAINT "laundry_service_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "operators_laundries" (
	"id" serial PRIMARY KEY NOT NULL,
	"operator_id" uuid NOT NULL,
	"laundry_id" uuid NOT NULL,
	CONSTRAINT "operators_laundries_operator_id_unique" UNIQUE("operator_id")
);
--> statement-breakpoint
CREATE TABLE "order_service" (
	"id" serial PRIMARY KEY NOT NULL,
	"order_id" uuid NOT NULL,
	"service_id" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE "orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_number" varchar NOT NULL,
	"client_id" uuid NOT NULL,
	"laundry_id" uuid NOT NULL,
	"operator_id" uuid NOT NULL,
	"status" "order_status" DEFAULT 'in_processing',
	"description" varchar,
	"value" numeric(10, 2) NOT NULL,
	"payment_status" "payment_status" DEFAULT 'not_paid',
	"order_date" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"username" varchar(255) NOT NULL,
	"email" varchar(255) NOT NULL,
	"phone" varchar(15) NOT NULL,
	"password" text NOT NULL,
	"status" "user_status" DEFAULT 'active',
	"admin_type" "admin_type" DEFAULT 'none',
	"role" "user_role" NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email"),
	CONSTRAINT "users_phone_unique" UNIQUE("phone")
);
--> statement-breakpoint
ALTER TABLE "laundry_service" ADD CONSTRAINT "laundry_service_laundry_id_laundry_id_fk" FOREIGN KEY ("laundry_id") REFERENCES "public"."laundry"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "operators_laundries" ADD CONSTRAINT "operators_laundries_operator_id_users_id_fk" FOREIGN KEY ("operator_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "operators_laundries" ADD CONSTRAINT "operators_laundries_laundry_id_laundry_id_fk" FOREIGN KEY ("laundry_id") REFERENCES "public"."laundry"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_service" ADD CONSTRAINT "order_service_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_service" ADD CONSTRAINT "order_service_service_id_laundry_service_id_fk" FOREIGN KEY ("service_id") REFERENCES "public"."laundry_service"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_laundry_id_laundry_id_fk" FOREIGN KEY ("laundry_id") REFERENCES "public"."laundry"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_operator_id_users_id_fk" FOREIGN KEY ("operator_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;