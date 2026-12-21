"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, Cpu, Database, KeyRound, Save, Settings as SettingsIcon, Shield } from "lucide-react";

import { ApiConfigAlert } from "@/components/shared/ApiConfigAlert";
import { DEFAULT_VISION_MODELS, ModelSelector } from "@/components/shared/ModelSelector";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  extractApiError,
  fetchHealth,
  fetchPlatforms,
  type PromptForgeApiError,
} from "@/lib/api";
import {
  DEFAULT_PREFERENCES,
  loadPreferences,
  savePreferences,
  type UserPreferences,
} from "@/lib/preferences";
import type {
  HealthStatus,
  PlatformInfo,
  StyleStrength,
  TargetPlatform,
  TransformationMode,
} from "@/lib/types";

export default function SettingsPage() {
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [platforms, setPlatforms] = useState<PlatformInfo[]>([]);
  const [error, setError] = useState<PromptForgeApiError | null>(null);
  const [prefs, setPrefs] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPrefs(loadPreferences());
    }, 0);
    Promise.all([fetchHealth(), fetchPlatforms()])
      .then(([h, p]) => {
        setHealth(h);
        setPlatforms(p);
        setError(null);
      })
      .catch((err) => setError(extractApiError(err)));
    return () => window.clearTimeout(timer);
  }, []);

  const handleSavePrefs = (e: React.FormEvent) => {
    e.preventDefault();
    savePreferences(prefs);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  return (
    <div className="space-y-6">
      <div>
        <Badge variant="neutral" className="mb-2">
          <SettingsIcon className="h-3 w-3" />
          Workspace & Provider Configuration
        </Badge>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">Settings</h1>
        <p className="mt-1 text-sm text-slate-400">
          Inspect backend AI provider health, privacy defaults, and supported image-generation adapters.
        </p>
      </div>

      <ApiConfigAlert error={error} />

      {/* Backend & AI Status */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-cyan-400" />
              Backend & AI Provider Status
            </CardTitle>
            <CardDescription>
              API keys remain exclusively on the backend in <code>backend/.env</code>.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center justify-between rounded-xl border border-[#252D3B] bg-[#0D1119] px-4 py-3">
              <span className="text-slate-300 flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-purple-400" />
                Vision AI Provider (
                {health?.provider_mode === "nvidia"
                  ? "NVIDIA NIM"
                  : health?.provider_mode === "gemini"
                  ? "Google AI Studio (Gemini)"
                  : health?.provider_mode === "openrouter"
                  ? "OpenRouter"
                  : health?.provider_mode === "openai"
                  ? "OpenAI"
                  : "Unconfigured"}
                )
              </span>
              {health ? (
                <Badge variant={health.ai_configured ? "success" : "warning"}>
                  {health.ai_configured ? "Configured" : "API Key Missing"}
                </Badge>
              ) : (
                <Badge variant="neutral">Checking...</Badge>
              )}
            </div>

            <div className="flex items-center justify-between rounded-xl border border-[#252D3B] bg-[#0D1119] px-4 py-3">
              <span className="text-slate-300 flex items-center gap-2">
                <Database className="h-4 w-4 text-cyan-400" />
                Database Engine
              </span>
              <Badge variant={health?.database === "connected" ? "success" : "neutral"}>
                {health?.database === "connected" ? "Connected" : "Checking..."}
              </Badge>
            </div>

            {health && (
              <div className="rounded-xl border border-[#252D3B] bg-[#0D1119] p-4 space-y-1.5 text-xs text-slate-300">
                <p>
                  <span className="text-slate-500">Primary Vision Model:</span> {health.vision_model}
                </p>
                <p>
                  <span className="text-slate-500">Fallback Models:</span>{" "}
                  {health.fallback_models?.length ? health.fallback_models.join(", ") : "None"}
                </p>
                <p>
                  <span className="text-slate-500">Auto-Fallback:</span>{" "}
                  {health.enable_model_fallback ? "Enabled" : "Disabled"}
                </p>
                <p>
                  <span className="text-slate-500">Max Upload Limit:</span>{" "}
                  {health.max_upload_size_mb} MB
                </p>
                <p>
                  <span className="text-slate-500">AI Rate Limit:</span> {health.rate_limit_rpm}{" "}
                  requests/min
                </p>
              </div>
            )}

            {health && !health.ai_configured && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-100 space-y-2">
                <p className="font-semibold text-amber-200">How to enable AI analysis (NVIDIA NIM):</p>
                <ol className="list-decimal list-inside space-y-1 text-amber-100/90">
                  <li>
                    Get an API key from NVIDIA Build (<code>build.nvidia.com</code>).
                  </li>
                  <li>
                    Set <code>NVIDIA_API_KEY=nvapi-...</code> in Railway Variables (or in <code>backend/.env</code> locally).
                  </li>
                  <li>Restart / redeploy the FastAPI backend server.</li>
                </ol>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Privacy & Workflow Preferences */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-emerald-400" />
              Privacy & Workflow Defaults
            </CardTitle>
            <CardDescription>
              Uploaded images are deleted immediately after processing unless thumbnail saving is opted in.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSavePrefs} className="space-y-4">
              <label className="flex items-start gap-3 rounded-xl border border-[#252D3B] bg-[#0D1119] p-3.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefs.saveThumbnailsInHistory}
                  onChange={(e) =>
                    setPrefs({ ...prefs, saveThumbnailsInHistory: e.target.checked })
                  }
                  className="mt-0.5 h-4 w-4 rounded border-[#252D3B] bg-[#090B10] accent-cyan-500"
                />
                <div className="text-xs">
                  <p className="font-medium text-white">Save Preview Thumbnails in History</p>
                  <p className="mt-0.5 text-slate-400">
                    When disabled (default), no image pixels are retained in SQLite after prompt generation.
                  </p>
                </div>
              </label>

              <ModelSelector
                value={prefs.defaultVisionModel}
                models={health?.available_models?.length ? health.available_models : DEFAULT_VISION_MODELS}
                onChange={(modelId) => setPrefs({ ...prefs, defaultVisionModel: modelId })}
              />

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Default Target Platform
                </label>
                <select
                  value={prefs.defaultPlatform}
                  onChange={(e) =>
                    setPrefs({ ...prefs, defaultPlatform: e.target.value as TargetPlatform })
                  }
                  className="h-10 w-full rounded-xl border border-[#252D3B] bg-[#090B10] px-3 text-sm text-slate-100"
                >
                  <option value="openai">OpenAI Image Generation</option>
                  <option value="midjourney">Midjourney</option>
                  <option value="stable_diffusion">Stable Diffusion (SDXL / SD3.5)</option>
                  <option value="flux">FLUX (FLUX.1)</option>
                  <option value="universal">Universal</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Default Transform Mode
                  </label>
                  <select
                    value={prefs.defaultTransformationMode}
                    onChange={(e) =>
                      setPrefs({
                        ...prefs,
                        defaultTransformationMode: e.target.value as TransformationMode,
                      })
                    }
                    className="h-10 w-full rounded-xl border border-[#252D3B] bg-[#090B10] px-3 text-sm text-slate-100"
                  >
                    <option value="preserve_subject_transfer_style">
                      Preserve Subject, Transfer Style
                    </option>
                    <option value="recreate_reference">Recreate Reference</option>
                    <option value="replace_subject">Replace Subject</option>
                    <option value="creative_transformation">Creative Transformation</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Default Style Strength
                  </label>
                  <select
                    value={prefs.defaultStyleStrength}
                    onChange={(e) =>
                      setPrefs({
                        ...prefs,
                        defaultStyleStrength: e.target.value as StyleStrength,
                      })
                    }
                    className="h-10 w-full rounded-xl border border-[#252D3B] bg-[#090B10] px-3 text-sm text-slate-100"
                  >
                    <option value="subtle">Subtle</option>
                    <option value="balanced">Balanced</option>
                    <option value="strong">Strong</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                {savedNotice ? (
                  <span className="flex items-center gap-1.5 text-xs text-emerald-400">
                    <CheckCircle2 className="h-4 w-4" />
                    Preferences saved
                  </span>
                ) : (
                  <span />
                )}
                <Button type="submit">
                  <Save className="h-4 w-4" />
                  Save Preferences
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Platform Adapters Registry */}
      {platforms.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Supported Image-Generation Platform Adapters</CardTitle>
            <CardDescription>
              Capability matrix across external and direct-API image generators.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {platforms.map((p) => (
              <div
                key={p.id}
                className="rounded-xl border border-[#252D3B] bg-[#0D1119] p-4 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-white">{p.name}</p>
                  <Badge variant={p.supports_direct_api_generation ? "cyan" : "neutral"}>
                    {p.supports_direct_api_generation ? "Direct API" : "Copy & Paste"}
                  </Badge>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">{p.instructions}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
