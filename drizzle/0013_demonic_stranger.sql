CREATE TYPE "public"."laundry_status" AS ENUM('active', 'inactive');--> statement-breakpoint
ALTER TABLE "clients" DROP CONSTRAINT "clients_phone_unique";--> statement-breakpoint
ALTER TABLE "laundry" ADD COLUMN "status" "laundry_status" DEFAULT 'active';