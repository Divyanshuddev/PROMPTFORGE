"use client";

import React, { useEffect, useState } from "react";
import {
  Check,
  Copy,
  Download,
  Image as ImageIcon,
  Info,
  Loader2,
  Sparkles,
  Wand2,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import {
  extractApiError,
  fetchPlatforms,
  generateDirectPreviewApi,
  optimizePromptApi,
  type PromptForgeApiError,
} from "@/lib/api";
import type { OptimizePromptResponse, PlatformInfo, TargetPlatform } from "@/lib/types";
import { downloadTextFile } from "@/lib/utils";
import { ApiConfigAlert } from "./ApiConfigAlert";

export function PlatformOptimizerPanel({
  sourcePrompt,
  defaultAspectRatio = "",
  includeSubjectReferenceNote = false,
}: {
  sourcePrompt: string;
  defaultAspectRatio?: string;
  includeSubjectReferenceNote?: boolean;
}) {
  const [platforms, setPlatforms] = useState<PlatformInfo[]>([]);
  const [selectedPlatform, setSelectedPlatform] = useState<TargetPlatform>("openai");
  const [aspectRatioOverride, setAspectRatioOverride] = useState<string | null>(null);
  const aspectRatio = aspectRatioOverride ?? defaultAspectRatio;
  const [guidance, setGuidance] = useState("");
  const [loading, setLoading] = useState(false);
  const [generatingPreview, setGeneratingPreview] = useState(false);
  const [result, setResult] = useState<OptimizePromptResponse | null>(null);
  const [generatedPreview, setGeneratedPreview] = useState<{
    image_base64: string;
    model: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<PromptForgeApiError | null>(null);

  useEffect(() => {
    fetchPlatforms()
      .then(setPlatforms)
      .catch(() => {
        // Fallback minimal list if backend unreachable until user retries
      });
  }, []);

  const currentPlatformInfo = platforms.find((p) => p.id === selectedPlatform);

  const handleOptimize = async () => {
    if (!sourcePrompt.trim()) return;
    setLoading(true);
    setError(null);
    setGeneratedPreview(null);
    try {
      const res = await optimizePromptApi({
        prompt: sourcePrompt,
        target_platform: selectedPlatform,
        aspect_ratio: aspectRatio.trim() || undefined,
        include_subject_reference_note: includeSubjectReferenceNote,
        additional_guidance: guidance.trim() || undefined,
      });
      setResult(res);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleDirectGenerate = async () => {
    const promptToRun = result?.optimized_prompt || sourcePrompt;
    if (!promptToRun.trim()) return;
    setGeneratingPreview(true);
    setError(null);
    try {
      const res = await generateDirectPreviewApi({
        prompt: promptToRun.slice(0, 3900),
        platform: selectedPlatform,
        size: "1024x1024",
      });
      setGeneratedPreview({ image_base64: res.image_base64, model: res.model });
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setGeneratingPreview(false);
    }
  };

  const handleCopy = async () => {
    if (!result) return;
    const text = result.negative_prompt
      ? `${result.optimized_prompt}\n\nNegative Prompt:\n${result.negative_prompt}`
      : result.optimized_prompt;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleExport = () => {
    if (!result) return;
    const lines = [
      `Platform: ${result.platform_name}`,
      "",
      "Prompt:",
      result.optimized_prompt,
    ];
    if (result.negative_prompt) {
      lines.push("", "Negative Prompt:", result.negative_prompt);
    }
    lines.push("", "Platform Instructions:", result.platform_instructions);
    downloadTextFile(`promptforge-${result.target_platform}.txt`, lines.join("\n"));
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Wand2 className="h-4 w-4 text-purple-400" />
              Universal Platform Prompt Optimizer
            </CardTitle>
            <CardDescription>
              Adapt your prompt for OpenAI, Midjourney, Stable Diffusion, FLUX, or other generators.
            </CardDescription>
          </div>
          {result && (
            <Badge variant={result.used_ai_optimization ? "cyan" : "neutral"}>
              {result.used_ai_optimization ? `AI Optimized (${result.model})` : "Formatted Output"}
            </Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Target Platform
            </label>
            <select
              value={selectedPlatform}
              onChange={(e) => {
                setSelectedPlatform(e.target.value as TargetPlatform);
                setResult(null);
              }}
              className="h-10 w-full rounded-xl border border-[#252D3B] bg-[#090B10] px-3 text-sm text-slate-100 focus:border-cyan-500/60 focus:outline-none"
            >
              {(platforms.length
                ? platforms
                : [
                    { id: "openai", name: "OpenAI Image Generation" },
                    { id: "midjourney", name: "Midjourney" },
                    { id: "stable_diffusion", name: "Stable Diffusion (SDXL / SD3.5)" },
                    { id: "flux", name: "FLUX (FLUX.1)" },
                    { id: "universal", name: "Universal (Model-Agnostic)" },
                    { id: "other", name: "Other Compatible Generators" },
                  ]
              ).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Aspect Ratio (Optional)
            </label>
            <select
              value={aspectRatio}
              onChange={(e) => setAspectRatioOverride(e.target.value)}
              className="h-10 w-full rounded-xl border border-[#252D3B] bg-[#090B10] px-3 text-sm text-slate-100 focus:border-cyan-500/60 focus:outline-none"
            >
              <option value="">Keep unspecified</option>
              <option value="1:1">1:1 (Square)</option>
              <option value="4:5">4:5 (Portrait)</option>
              <option value="3:4">3:4 (Editorial)</option>
              <option value="16:9">16:9 (Widescreen)</option>
              <option value="9:16">9:16 (Vertical)</option>
              <option value="3:2">3:2 (35mm Photo)</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Extra Platform Notes
            </label>
            <input
              type="text"
              value={guidance}
              onChange={(e) => setGuidance(e.target.value)}
              placeholder="e.g. emphasize 35mm film grain"
              className="h-10 w-full rounded-xl border border-[#252D3B] bg-[#090B10] px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500/60 focus:outline-none"
            />
          </div>
        </div>

        {currentPlatformInfo && (
          <div className="flex items-start gap-2.5 rounded-xl border border-[#252D3B] bg-[#0D1119] p-3.5 text-xs text-slate-300">
            <Info className="h-4 w-4 shrink-0 text-cyan-400 mt-0.5" />
            <div className="space-y-1">
              <p>{currentPlatformInfo.instructions}</p>
              {includeSubjectReferenceNote && (
                <p className="text-purple-300">{currentPlatformInfo.reference_image_guidance}</p>
              )}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            disabled={loading || !sourcePrompt.trim()}
            onClick={handleOptimize}
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Optimizing...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Optimize for Platform
              </>
            )}
          </Button>

          {currentPlatformInfo?.supports_direct_api_generation && (
            <Button
              type="button"
              variant="secondary"
              disabled={generatingPreview || !sourcePrompt.trim()}
              onClick={handleDirectGenerate}
            >
              {generatingPreview ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Generating Preview...
                </>
              ) : (
                <>
                  <ImageIcon className="h-4 w-4" />
                  Generate via OpenAI Adapter
                </>
              )}
            </Button>
          )}
        </div>

        <ApiConfigAlert error={error} />

        {result && (
          <div className="space-y-3 rounded-2xl border border-[#252D3B] bg-[#0D1119] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                {result.platform_name} Output
              </span>
              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" size="sm" onClick={handleCopy}>
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy
                    </>
                  )}
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={handleExport}>
                  <Download className="h-3.5 w-3.5" />
                  Export TXT
                </Button>
              </div>
            </div>

            <Textarea
              value={result.optimized_prompt}
              onChange={(e) =>
                setResult({ ...result, optimized_prompt: e.target.value })
              }
              rows={5}
            />

            {result.negative_prompt && (
              <div>
                <p className="mb-1 text-xs font-medium text-slate-400">Negative Prompt</p>
                <Textarea
                  value={result.negative_prompt}
                  onChange={(e) =>
                    setResult({ ...result, negative_prompt: e.target.value })
                  }
                  rows={2}
                />
              </div>
            )}
          </div>
        )}

        {generatedPreview && (
          <div className="rounded-2xl border border-[#252D3B] bg-[#0D1119] p-4 space-y-2">
            <p className="text-xs font-medium text-slate-300">
              Direct Adapter Output ({generatedPreview.model})
            </p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={generatedPreview.image_base64}
              alt="Direct adapter preview"
              className="max-h-96 rounded-xl border border-[#252D3B]"
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
