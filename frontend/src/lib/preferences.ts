import type { StyleStrength, TargetPlatform, TransformationMode } from "./types";

export interface UserPreferences {
  saveThumbnailsInHistory: boolean;
  defaultPlatform: TargetPlatform;
  defaultTransformationMode: TransformationMode;
  defaultStyleStrength: StyleStrength;
  defaultVisionModel: string;
}

const PREFS_KEY = "promptforge_preferences_v1";

export const DEFAULT_PREFERENCES: UserPreferences = {
  saveThumbnailsInHistory: false,
  defaultPlatform: "openai",
  defaultTransformationMode: "preserve_subject_transfer_style",
  defaultStyleStrength: "balanced",
  defaultVisionModel: "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning",
};

export function loadPreferences(): UserPreferences {
  if (typeof window === "undefined") return DEFAULT_PREFERENCES;
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    return { ...DEFAULT_PREFERENCES, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function savePreferences(prefs: UserPreferences): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}
