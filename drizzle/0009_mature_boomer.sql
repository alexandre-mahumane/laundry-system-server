ALTER TABLE "top_monthly_clients" ADD COLUMN "name" varchar NOT NULL;
ALTER TABLE "top_monthly_clients" ADD COLUMN "phone" varchar NOT NULL;
ALTER TABLE "top_monthly_clients" ADD COLUMN "total_service" numeric NOT NULL;--> statement-breakpoint
ALTER TABLE "top_monthly_clients" ADD COLUMN "total_spent" numeric NOT NULL;
-- DROP TABLE "top_monthly_clients" 
 