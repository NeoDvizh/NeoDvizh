-- Add veo3_1 and veo3_1_fast to kie_ai_model enum if they don't exist
DO $$ BEGIN
  ALTER TYPE "public"."kie_ai_model" ADD VALUE IF NOT EXISTS 'veo3_1';
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  ALTER TYPE "public"."kie_ai_model" ADD VALUE IF NOT EXISTS 'veo3_1_fast';
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
