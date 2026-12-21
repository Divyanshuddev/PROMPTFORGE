"use client";

import React from "react";
import { Cpu } from "lucide-react";

import type { VisionModelSpec } from "@/lib/types";

export const DEFAULT_VISION_MODELS: VisionModelSpec[] = [
  {
    id: "gemini-3-flash-preview",
    name: "Google Gemini 3 Flash Preview",
    provider: "Google AI Studio",
    tier: "Recommended",
    description: "Verified working multimodal vision model with fast response times and structured JSON output.",
  },
  {
    id: "gemini-3.8-flash",
    name: "Google Gemini 3.8 Flash",
    provider: "Google AI Studio",
    tier: "Fallback",
    description: "Secondary Flash-series multimodal model used automatically if primary hits a temporary error.",
  },
  {
    id: "gemini-3.6-flash",
    name: "Google Gemini 3.6 Flash",
    provider: "Google AI Studio",
    tier: "Fallback",
    description: "Additional Flash-series multimodal fallback model.",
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
        value={active?.id || value}
        disabled={disabled || models.length <= 1}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 w-full rounded-xl border border-[#252D3B] bg-[#090B10] px-3 text-sm text-slate-100 focus:border-cyan-500/60 focus:outline-none disabled:opacity-75"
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
