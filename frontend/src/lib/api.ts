import axios, { AxiosError } from "axios";

import type {
  AnalyzeResponse,
  ApiErrorPayload,
  DashboardStats,
  HealthStatus,
  HistoryItem,
  HistoryListResponse,
  OptimizePromptResponse,
  PlatformInfo,
  PromptAction,
  PromptListResponse,
  SavedPrompt,
  StructuredVisualAnalysis,
  TargetPlatform,
  TransformResponse,
} from "./types";
import type { TransformationFormValues } from "./validation";

function normalizeApiBaseUrl(rawUrl: string | undefined): string {
  const trimmed = (rawUrl || "").trim().replace(/\/+$/, "");
  if (!trimmed) return "http://localhost:8000";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const scheme =
    trimmed.startsWith("localhost") || trimmed.startsWith("127.0.0.1") ? "http://" : "https://";
  return `${scheme}${trimmed}`;
}

const API_BASE_URL = normalizeApiBaseUrl(process.env.NEXT_PUBLIC_API_URL);

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 90_000,
});

export class PromptForgeApiError extends Error {
  code: string;
  statusCode?: number;
  details?: Record<string, unknown>;

  constructor(
    message: string,
    code = "REQUEST_FAILED",
    statusCode?: number,
    details?: Record<string, unknown>
  ) {
    super(message);
    this.name = "PromptForgeApiError";
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }
}

export function extractApiError(err: unknown): PromptForgeApiError {
  if (err instanceof PromptForgeApiError) return err;
  if (axios.isAxiosError(err)) {
    const axiosErr = err as AxiosError<ApiErrorPayload | { detail?: ApiErrorPayload | string }>;
    const status = axiosErr.response?.status;
    const data = axiosErr.response?.data;

    if (typeof data === "object" && data !== null && "code" in data && "message" in data) {
      return new PromptForgeApiError(data.message, data.code, status, data.details);
    }
    if (typeof data === "object" && data !== null && "detail" in data && data.detail) {
      if (typeof data.detail === "string") {
        return new PromptForgeApiError(data.detail, "HTTP_ERROR", status);
      }
      return new PromptForgeApiError(
        data.detail.message || "Request failed",
        data.detail.code || "HTTP_ERROR",
        status,
        data.detail.details
      );
    }
    if (typeof data === "string" && status === 404) {
      return new PromptForgeApiError(
        `API endpoint returned 404 at ${API_BASE_URL}. Verify NEXT_PUBLIC_API_URL includes https:// and points to your Railway backend.`,
        "NOT_FOUND",
        404
      );
    }
    if (axiosErr.code === "ERR_NETWORK" || !axiosErr.response) {
      return new PromptForgeApiError(
        `Unable to reach the PromptForge backend at ${API_BASE_URL}. Ensure the FastAPI server is running.`,
        "BACKEND_UNREACHABLE"
      );
    }
    return new PromptForgeApiError(axiosErr.message, "AXIOS_ERROR", status);
  }
  return new PromptForgeApiError(
    err instanceof Error ? err.message : "An unexpected error occurred."
  );
}

export async function fetchHealth(): Promise<HealthStatus> {
  const { data } = await apiClient.get<HealthStatus>("/api/health");
  return data;
}

export async function fetchDashboardStats(): Promise<DashboardStats> {
  const { data } = await apiClient.get<DashboardStats>("/api/history/stats");
  return data;
}

export async function analyzeImageApi(
  file: File,
  options?: {
    saveThumbnail?: boolean;
    model?: string;
    onProgress?: (percent: number) => void;
  }
): Promise<AnalyzeResponse> {
  const formData = new FormData();
  formData.append("image", file);
  formData.append("save_thumbnail", String(Boolean(options?.saveThumbnail)));
  if (options?.model) {
    formData.append("model", options.model);
  }

  const { data } = await apiClient.post<AnalyzeResponse>("/api/analyze", formData, {
    headers: { "Content-Type": "multipart/form-data" },
    onUploadProgress: (evt) => {
      if (evt.total && options?.onProgress) {
        options.onProgress(Math.round((evt.loaded / evt.total) * 100));
      }
    },
  });
  return data;
}

export async function refinePromptApi(payload: {
  prompt: string;
  action: PromptAction;
  analysis?: StructuredVisualAnalysis;
  instructions?: string;
  model?: string;
}): Promise<{ prompt: string; action: PromptAction; provider: string; model: string }> {
  const { data } = await apiClient.post("/api/analyze/refine", payload);
  return data;
}

export async function transformSubjectApi(
  params: {
    referenceImage: File;
    subjectImage: File;
    values: TransformationFormValues;
    saveThumbnails?: boolean;
    model?: string;
  },
  onProgress?: (percent: number) => void
): Promise<TransformResponse> {
  const formData = new FormData();
  formData.append("reference_image", params.referenceImage);
  formData.append("subject_image", params.subjectImage);
  formData.append("mode", params.values.mode);
  formData.append("style_strength", params.values.style_strength);
  formData.append("save_thumbnails", String(Boolean(params.saveThumbnails)));
  if (params.model) {
    formData.append("model", params.model);
  }

  const optionalFields: (keyof TransformationFormValues)[] = [
    "subject_description",
    "background_changes",
    "lighting_preferences",
    "color_preferences",
    "camera_angle",
    "aspect_ratio",
    "additional_instructions",
  ];

  for (const field of optionalFields) {
    const val = params.values[field];
    if (val && val.trim()) {
      formData.append(field, val.trim());
    }
  }

  const { data } = await apiClient.post<TransformResponse>("/api/transform", formData, {
    headers: { "Content-Type": "multipart/form-data" },
    onUploadProgress: (evt) => {
      if (evt.total && onProgress) {
        onProgress(Math.round((evt.loaded / evt.total) * 100));
      }
    },
  });
  return data;
}

export async function fetchPlatforms(): Promise<PlatformInfo[]> {
  const { data } = await apiClient.get<PlatformInfo[]>("/api/prompts/platforms");
  return data;
}

export async function optimizePromptApi(payload: {
  prompt: string;
  target_platform: TargetPlatform;
  aspect_ratio?: string;
  include_subject_reference_note?: boolean;
  additional_guidance?: string;
}): Promise<OptimizePromptResponse> {
  const { data } = await apiClient.post<OptimizePromptResponse>(
    "/api/prompts/optimize",
    payload
  );
  return data;
}

export async function generateDirectPreviewApi(payload: {
  prompt: string;
  platform: TargetPlatform;
  size?: "1024x1024" | "1536x1024" | "1024x1536";
}): Promise<{
  image_base64: string;
  mime_type: string;
  revised_prompt: string | null;
  provider: string;
  model: string;
}> {
  const { data } = await apiClient.post("/api/prompts/generate-preview", payload);
  return data;
}

export async function fetchPrompts(params?: {
  page?: number;
  page_size?: number;
  search?: string;
  category?: string;
  tag?: string;
}): Promise<PromptListResponse> {
  const { data } = await apiClient.get<PromptListResponse>("/api/prompts", { params });
  return data;
}

export async function createPromptApi(payload: {
  title: string;
  prompt_text: string;
  negative_prompt?: string | null;
  category: string;
  tags: string[];
  target_platform: TargetPlatform;
  analysis_data?: Record<string, unknown> | null;
  image_metadata?: Record<string, unknown> | null;
  history_id?: string | null;
}): Promise<SavedPrompt> {
  const { data } = await apiClient.post<SavedPrompt>("/api/prompts", payload);
  return data;
}

export async function updatePromptApi(
  id: string,
  payload: Partial<{
    title: string;
    prompt_text: string;
    negative_prompt: string | null;
    category: string;
    tags: string[];
    target_platform: TargetPlatform;
  }>
): Promise<SavedPrompt> {
  const { data } = await apiClient.put<SavedPrompt>(`/api/prompts/${id}`, payload);
  return data;
}

export async function deletePromptApi(id: string): Promise<void> {
  await apiClient.delete(`/api/prompts/${id}`);
}

export async function fetchHistory(params?: {
  page?: number;
  page_size?: number;
  analysis_type?: string;
}): Promise<HistoryListResponse> {
  const { data } = await apiClient.get<HistoryListResponse>("/api/history", { params });
  return data;
}

export async function fetchHistoryItem(id: string): Promise<HistoryItem> {
  const { data } = await apiClient.get<HistoryItem>(`/api/history/${id}`);
  return data;
}

export async function deleteHistoryItem(id: string): Promise<void> {
  await apiClient.delete(`/api/history/${id}`);
}
