ALTER TABLE "order_service" ALTER COLUMN "created_at" SET DATA TYPE date;--> statement-breakpoint
ALTER TABLE "order_service" ALTER COLUMN "created_at" SET DEFAULT now();