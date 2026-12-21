"use client";

import React from "react";
import { Cpu } from "lucide-react";

import type { VisionModelSpec } from "@/lib/types";

export const DEFAULT_VISION_MODELS: VisionModelSpec[] = [
  {
    id: "nvidia/nemotron-3.5-super-vl-120b-a12b",
    name: "NVIDIA Nemotron 3.5 Super VL 120B",
    provider: "NVIDIA NIM",
    tier: "Primary",
    description: "120B-A12B MoE vision-language model via NVIDIA NIM for visual analysis and structured JSON prompts.",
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
        Vision AI Model (NVIDIA NIM)
      </label>
      <select
        value={active?.id || value}
        disabled={disabled || models.length <= 1}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 w-full rounded-xl border border-[#252D3B] bg-[#090B10] px-3 text-sm text-slate-100 focus:border-cyan-500/60 focus:outline-none disabled:opacity-75"
      >
        {models.map((m) => (
          <option key={m.id} value={m.id}>
            {m.name} ({m.id})
          </option>
        ))}
      </select>
      {active && <p className="text-[11px] text-slate-400">{active.description}</p>}
    </div>
  );
}
