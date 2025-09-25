CREATE TABLE "monthly_report" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"date" varchar NOT NULL,
	"laundry_id" uuid NOT NULL,
	"total_gain" numeric(10, 2) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "top_services" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"date" varchar NOT NULL,
	"laundry_id" uuid NOT NULL,
	"service_id" uuid NOT NULL,
	"total_services" numeric NOT NULL,
	"name" varchar NOT NULL,
	"price" numeric(10, 2) NOT NULL,
	"total_gain" numeric(10, 2) NOT NULL
);
--> statement-breakpoint
ALTER TABLE "monthly_report" ADD CONSTRAINT "monthly_report_laundry_id_laundry_id_fk" FOREIGN KEY ("laundry_id") REFERENCES "public"."laundry"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "top_services" ADD CONSTRAINT "top_services_laundry_id_laundry_id_fk" FOREIGN KEY ("laundry_id") REFERENCES "public"."laundry"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "top_services" ADD CONSTRAINT "top_services_service_id_laundry_service_id_fk" FOREIGN KEY ("service_id") REFERENCES "public"."laundry_service"("id") ON DELETE no action ON UPDATE no action;