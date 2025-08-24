CREATE TABLE "top_monthly_clients" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"date" varchar NOT NULL,
	"laundry_id" uuid NOT NULL,
	"client_id" uuid NOT NULL
);
--> statement-breakpoint
ALTER TABLE "top_monthly_clients" ADD CONSTRAINT "top_monthly_clients_laundry_id_laundry_id_fk" FOREIGN KEY ("laundry_id") REFERENCES "public"."laundry"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "top_monthly_clients" ADD CONSTRAINT "top_monthly_clients_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "top_monthly_clients" ADD COLUMN "name" varchar NOT NULL;
ALTER TABLE "top_monthly_clients" ADD COLUMN "phone" varchar NOT NULL;
ALTER TABLE "top_monthly_clients" ADD COLUMN "total_service" numeric NOT NULL;--> statement-breakpoint
ALTER TABLE "top_monthly_clients" ADD COLUMN "total_spent" numeric NOT NULL;
-- DROP TABLE "top_monthly_clients" 
 