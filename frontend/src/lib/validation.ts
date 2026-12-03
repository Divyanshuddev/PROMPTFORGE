import { z } from "zod";

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
] as const;

export const ALLOWED_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp"] as const;

export const DEFAULT_MAX_UPLOAD_MB = 10;

export function validateImageFile(
  file: File,
  maxSizeMb: number = DEFAULT_MAX_UPLOAD_MB
): { valid: true } | { valid: false; error: string } {
  const lowerName = file.name.toLowerCase();
  const hasAllowedExt = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  const hasAllowedMime =
    !file.type ||
    ALLOWED_IMAGE_MIME_TYPES.includes(
      file.type.toLowerCase() as (typeof ALLOWED_IMAGE_MIME_TYPES)[number]
    );

  if (!hasAllowedExt || !hasAllowedMime) {
    return {
      valid: false,
      error: "Unsupported file type. Please upload a JPG, JPEG, PNG, or WebP image.",
    };
  }

  if (file.size === 0) {
    return {
      valid: false,
      error: "The selected file is empty.",
    };
  }

  const maxBytes = maxSizeMb * 1024 * 1024;
  if (file.size > maxBytes) {
    return {
      valid: false,
      error: `File size exceeds the ${maxSizeMb} MB limit.`,
    };
  }

  return { valid: true };
}

export const transformationFormSchema = z.object({
  mode: z.enum([
    "preserve_subject_transfer_style",
    "recreate_reference",
    "replace_subject",
    "creative_transformation",
  ]),
  style_strength: z.enum(["subtle", "balanced", "strong"]),
  subject_description: z.string().max(1000).optional(),
  background_changes: z.string().max(1000).optional(),
  lighting_preferences: z.string().max(500).optional(),
  color_preferences: z.string().max(500).optional(),
  camera_angle: z.string().max(300).optional(),
  aspect_ratio: z.string().max(32).optional(),
  additional_instructions: z.string().max(1500).optional(),
});

export type TransformationFormValues = z.infer<typeof transformationFormSchema>;

export const savePromptSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  prompt_text: z.string().trim().min(1, "Prompt text is required").max(12000),
  negative_prompt: z.string().max(4000).optional(),
  category: z.string().trim().min(1, "Category is required").max(80),
  tagsInput: z.string().max(400).optional(),
  target_platform: z.enum([
    "universal",
    "openai",
    "midjourney",
    "stable_diffusion",
    "flux",
    "other",
  ]),
});

export type SavePromptFormValues = z.infer<typeof savePromptSchema>;
