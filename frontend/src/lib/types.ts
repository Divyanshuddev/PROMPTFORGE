export interface ImageMetadata {
  filename: string;
  format: string;
  mime_type: string;
  width: number;
  height: number;
  file_size_bytes: number;
  thumbnail_base64?: string | null;
}

export interface StructuredVisualAnalysis {
  main_subject: string;
  subject_appearance: string;
  pose_and_positioning: string;
  clothing_and_accessories: string;
  background: string;
  environment: string;
  composition: string;
  camera_angle: string;
  lighting: string;
  color_palette: string;
  shadows: string;
  textures: string;
  artistic_style: string;
  photography_style: string;
  mood: string;
  visual_details: string;
  visible_facts: string[];
  uncertain_elements: string[];
  artistic_interpretation: string;
}

export interface AnalyzeResponse {
  history_id: string;
  provider: string;
  model: string;
  image: ImageMetadata;
  analysis: StructuredVisualAnalysis;
  generated_prompt: string;
}

export type PromptAction = "regenerate" | "improve" | "shorten" | "expand";

export type TransformationMode =
  | "preserve_subject_transfer_style"
  | "recreate_reference"
  | "replace_subject"
  | "creative_transformation";

export type StyleStrength = "subtle" | "balanced" | "strong";

export interface SubjectSummary {
  subject_type: string;
  defining_features: string;
  appearance_details: string;
  clothing_or_surface: string;
  visible_facts: string[];
  uncertain_elements: string[];
}

export interface TransformResponse {
  history_id: string;
  provider: string;
  model: string;
  mode: TransformationMode;
  style_strength: StyleStrength;
  reference_image: ImageMetadata;
  subject_image: ImageMetadata;
  reference_analysis: StructuredVisualAnalysis;
  subject_analysis: SubjectSummary;
  generated_prompt: string;
  identity_preservation_guidance: string;
  requires_subject_image_reference: boolean;
}

export type TargetPlatform =
  | "universal"
  | "openai"
  | "midjourney"
  | "stable_diffusion"
  | "flux"
  | "other";

export interface PlatformInfo {
  id: TargetPlatform;
  name: string;
  supports_direct_api_generation: boolean;
  supports_reference_image: boolean;
  supports_negative_prompt: boolean;
  instructions: string;
  reference_image_guidance: string;
}

export interface OptimizePromptResponse {
  target_platform: TargetPlatform;
  platform_name: string;
  optimized_prompt: string;
  negative_prompt: string | null;
  platform_instructions: string;
  reference_image_guidance: string;
  used_ai_optimization: boolean;
  provider: string | null;
  model: string | null;
}

export interface SavedPrompt {
  id: string;
  title: string;
  prompt_text: string;
  negative_prompt: string | null;
  category: string;
  tags: string[];
  target_platform: TargetPlatform;
  analysis_data: Record<string, unknown> | null;
  image_metadata: Record<string, unknown> | null;
  history_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface PromptListResponse {
  items: SavedPrompt[];
  total: number;
  page: number;
  page_size: number;
  categories: string[];
}

export interface HistoryItem {
  id: string;
  analysis_type: "image_to_prompt" | "subject_transformation" | string;
  original_filename: string;
  secondary_filename: string | null;
  image_format: string;
  image_width: number;
  image_height: number;
  file_size_bytes: number;
  thumbnail_base64: string | null;
  secondary_thumbnail_base64: string | null;
  transformation_mode: string | null;
  style_strength: string | null;
  structured_analysis: Record<string, unknown>;
  generated_prompt: string;
  user_customizations: Record<string, unknown> | null;
  provider: string;
  model: string;
  created_at: string;
}

export interface HistoryListResponse {
  items: HistoryItem[];
  total: number;
  page: number;
  page_size: number;
}

export interface DashboardStats {
  total_analyses: number;
  image_to_prompt_count: number;
  transformation_count: number;
  saved_prompts_count: number;
  openai_configured: boolean;
  active_vision_model: string;
  max_upload_size_mb: number;
}

export interface VisionModelSpec {
  id: string;
  name: string;
  provider: string;
  tier: string;
  description: string;
}

export interface HealthStatus {
  status: string;
  database: string;
  version: string;
  ai_configured: boolean;
  active_provider: string;
  provider_mode: "nvidia" | "gemini" | "openrouter" | "openai" | "unconfigured" | string;
  vision_model: string;
  text_model: string;
  image_model: string;
  fallback_models: string[];
  enable_model_fallback: boolean;
  available_models: VisionModelSpec[];
  direct_image_generation_configured: boolean;
  max_upload_size_mb: number;
  rate_limit_rpm: number;
}

export interface ApiErrorPayload {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}
