import { eq, and, or, desc, sql } from 'drizzle-orm';
import { db } from '../../shared/lib/database';
import { presets, type Preset, type NewPreset } from './schema';
import { generateId } from '../../shared/lib/utils';
import { NotFoundError, ForbiddenError } from '../../shared/lib/errors';
import type { KieAiModel, AspectRatio } from '../../shared/config/constants';

// Find preset by ID
export const findPresetById = async (id: string): Promise<Preset | null> => {
  const result = await db.select().from(presets).where(eq(presets.id, id)).limit(1);
  return result[0] || null;
};

// Find preset by ID with ownership check
export const findPresetByIdAndUser = async (id: string, userId: string): Promise<Preset | null> => {
  const result = await db
    .select()
    .from(presets)
    .where(
      and(
        eq(presets.id, id),
        or(
          eq(presets.userId, userId),
          eq(presets.isSystem, true),
          eq(presets.isPublic, true)
        )
      )
    )
    .limit(1);
  return result[0] || null;
};

// Create preset
export const createPreset = async (data: {
  userId?: string;
  name: string;
  description?: string;
  promptTemplate: string;
  model?: KieAiModel;
  aspectRatio?: AspectRatio;
  duration?: string;
  removeWatermark?: boolean;
  isSystem?: boolean;
  isPublic?: boolean;
  settings?: Record<string, unknown>;
}): Promise<Preset> => {
  const id = generateId();

  const [preset] = await db
    .insert(presets)
    .values({
      id,
      userId: data.userId,
      name: data.name,
      description: data.description,
      promptTemplate: data.promptTemplate,
      model: data.model || 'veo2',
      aspectRatio: data.aspectRatio || '16:9',
      duration: data.duration || '5',
      removeWatermark: data.removeWatermark ?? true,
      isSystem: data.isSystem || false,
      isPublic: data.isPublic || false,
      settings: data.settings,
    })
    .returning();

  return preset;
};

// Update preset
export const updatePreset = async (
  id: string,
  userId: string,
  data: Partial<Pick<Preset, 'name' | 'description' | 'promptTemplate' | 'model' | 'aspectRatio' | 'duration' | 'removeWatermark' | 'isPublic' | 'settings'>>
): Promise<Preset> => {
  const preset = await findPresetById(id);
  if (!preset) {
    throw new NotFoundError('Preset');
  }

  if (preset.isSystem) {
    throw new ForbiddenError('Cannot modify system presets');
  }

  if (preset.userId !== userId) {
    throw new ForbiddenError('Not authorized to modify this preset');
  }

  const [updated] = await db
    .update(presets)
    .set({
      ...data,
      updatedAt: new Date(),
    })
    .where(eq(presets.id, id))
    .returning();

  return updated;
};

// Delete preset
export const deletePreset = async (id: string, userId: string): Promise<void> => {
  const preset = await findPresetById(id);
  if (!preset) {
    throw new NotFoundError('Preset');
  }

  if (preset.isSystem) {
    throw new ForbiddenError('Cannot delete system presets');
  }

  if (preset.userId !== userId) {
    throw new ForbiddenError('Not authorized to delete this preset');
  }

  await db.delete(presets).where(eq(presets.id, id));
};

// Increment usage count
export const incrementPresetUsage = async (id: string): Promise<void> => {
  const preset = await findPresetById(id);
  if (!preset) return;

  const currentCount = parseInt(preset.usageCount || '0', 10);
  
  await db
    .update(presets)
    .set({
      usageCount: String(currentCount + 1),
      updatedAt: new Date(),
    })
    .where(eq(presets.id, id));
};

// Get user presets (including system and public)
export const getUserPresets = async (userId: string) => {
  const items = await db
    .select()
    .from(presets)
    .where(
      or(
        eq(presets.userId, userId),
        eq(presets.isSystem, true),
        eq(presets.isPublic, true)
      )
    )
    .orderBy(desc(presets.isSystem), desc(presets.createdAt));

  return items;
};

// Get system presets
export const getSystemPresets = async () => {
  const items = await db
    .select()
    .from(presets)
    .where(eq(presets.isSystem, true))
    .orderBy(desc(presets.createdAt));

  return items;
};

// Seed default system presets
export const seedSystemPresets = async () => {
  const existingSystem = await getSystemPresets();
  if (existingSystem.length > 0) return;

  const defaultPresets = [
    {
      name: 'Cinematic Landscape',
      description: 'Create stunning cinematic landscape videos',
      promptTemplate: 'Cinematic landscape shot of {scene}, golden hour lighting, dramatic clouds, 4K quality, smooth camera movement',
      aspectRatio: '16:9' as AspectRatio,
    },
    {
      name: 'Product Showcase',
      description: 'Professional product demonstration video',
      promptTemplate: 'Professional product showcase of {product}, clean white background, rotating view, soft studio lighting, commercial quality',
      aspectRatio: '16:9' as AspectRatio,
    },
    {
      name: 'Social Media Story',
      description: 'Vertical video for social media stories',
      promptTemplate: '{content}, dynamic motion graphics, trendy style, vibrant colors, suitable for TikTok/Instagram Reels',
      aspectRatio: '9:16' as AspectRatio,
    },
    {
      name: 'Abstract Art',
      description: 'Create abstract artistic videos',
      promptTemplate: 'Abstract art visualization of {concept}, flowing colors, ethereal movement, artistic interpretation, mesmerizing patterns',
      aspectRatio: '1:1' as AspectRatio,
    },
  ];

  for (const preset of defaultPresets) {
    await createPreset({
      ...preset,
      isSystem: true,
      isPublic: true,
    });
  }
};
