-- Add grok and grok-i2v to kie_ai_model enum if they don't exist
DO $$ BEGIN
  ALTER TYPE "public"."kie_ai_model" ADD VALUE IF NOT EXISTS 'grok';
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  ALTER TYPE "public"."kie_ai_model" ADD VALUE IF NOT EXISTS 'grok-i2v';
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
