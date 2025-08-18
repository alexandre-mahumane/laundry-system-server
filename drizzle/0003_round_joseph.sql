ALTER TABLE "laundry_service" DROP CONSTRAINT "laundry_service_name_unique";--> statement-breakpoint
ALTER TABLE "laundry_service" ADD COLUMN "created_at" timestamp DEFAULT now();