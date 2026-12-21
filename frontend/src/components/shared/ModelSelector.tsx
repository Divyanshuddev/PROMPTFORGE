"use client";

import React from "react";
import { Cpu } from "lucide-react";

import type { VisionModelSpec } from "@/lib/types";

export const DEFAULT_VISION_MODELS: VisionModelSpec[] = [
  {
    id: "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning",
    name: "NVIDIA Nemotron 3 Nano Omni 30B",
    provider: "NVIDIA NIM",
    tier: "Recommended",
    description: "Omni-modal 30B-A3B MoE reasoning model for detailed visual analysis and structured JSON prompts.",
  },
  {
    id: "gemini-3-flash-preview",
    name: "Google Gemini 3 Flash Preview",
    provider: "Google AI Studio (Free Tier)",
    tier: "Recommended",
    description: "Verified working multimodal vision model with fast response times and structured JSON output.",
  },
  {
    id: "gemini-3.8-flash",
    name: "Google Gemini 3.8 Flash",
    provider: "Google AI Studio (Free Tier)",
    tier: "Fallback",
    description: "Flash-series multimodal model (auto-fallback if temporarily unavailable).",
  },
  {
    id: "gemini-3.6-flash",
    name: "Google Gemini 3.6 Flash",
    provider: "Google AI Studio (Free Tier)",
    tier: "Fallback",
    description: "Secondary Flash-series fallback model.",
  },
  {
    id: "nvidia/nemotron-3.5-super-vl:free",
    name: "NVIDIA Nemotron 3.5 Super VL",
    provider: "OpenRouter (Free)",
    tier: "Recommended",
    description: "Large MoE vision-language model — reliable availability, OCR & structured breakdown.",
  },
  {
    id: "google/gemma-4-31b-it:free",
    name: "Google Gemma 4 31B",
    provider: "OpenRouter (Free)",
    tier: "High Detail",
    description: "Dense 31B vision model — rich visual nuance (auto-falls back if 429 rate-limited).",
  },
  {
    id: "google/gemma-4-26b-a4b-it:free",
    name: "Google Gemma 4 26B MoE",
    provider: "OpenRouter (Free)",
    tier: "Fast MoE",
    description: "Lightweight MoE vision model — fast turnaround with low latency.",
  },
  {
    id: "openrouter/free",
    name: "OpenRouter Free Auto-Router",
    provider: "OpenRouter (Auto)",
    tier: "Auto-Fallback",
    description: "Automatically routes to any online free vision model.",
  },
];

export function ModelSelector({
  value,
  onChange,
  models = DEFAULT_VISION_MODELS,
  disabled = false,
}: {
  value: string;
  onChange: (modelId: string) => void;
  models?: VisionModelSpec[];
  disabled?: boolean;
}) {
  const active = models.find((m) => m.id === value) || models[0];

  return (
    <div className="space-y-1.5">
      <label className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
        <Cpu className="h-3.5 w-3.5 text-cyan-400" />
        Vision AI Model (Auto-fallback enabled)
      </label>
      <select
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 w-full rounded-xl border border-[#252D3B] bg-[#090B10] px-3 text-sm text-slate-100 focus:border-cyan-500/60 focus:outline-none disabled:opacity-60"
      >
        {models.map((m) => (
          <option key={m.id} value={m.id}>
            {m.name} — {m.tier} ({m.id})
          </option>
        ))}
      </select>
      {active && <p className="text-[11px] text-slate-400">{active.description}</p>}
    </div>
  );
}
