CREATE TABLE "fee_skip" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"fee_item_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"skipped_by_user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "fee_item" ADD COLUMN "required" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "fee_skip" ADD CONSTRAINT "fee_skip_fee_item_id_fee_item_id_fk" FOREIGN KEY ("fee_item_id") REFERENCES "public"."fee_item"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fee_skip" ADD CONSTRAINT "fee_skip_student_id_student_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."student"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fee_skip" ADD CONSTRAINT "fee_skip_skipped_by_user_id_user_id_fk" FOREIGN KEY ("skipped_by_user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "fee_skip_unique" ON "fee_skip" USING btree ("fee_item_id","student_id");