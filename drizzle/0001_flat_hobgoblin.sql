CREATE TABLE "orders_daily_historic" (
	"id" serial PRIMARY KEY NOT NULL,
	"date" varchar NOT NULL,
	"total_orders" numeric NOT NULL,
	"total_paid" numeric NOT NULL,
	"laundry_id" uuid NOT NULL
);
--> statement-breakpoint
ALTER TABLE "orders_daily_historic" ADD CONSTRAINT "orders_daily_historic_laundry_id_laundry_id_fk" FOREIGN KEY ("laundry_id") REFERENCES "public"."laundry"("id") ON DELETE no action ON UPDATE no action;