"use client";

import React, { useState } from "react";
import { ChevronDown, ChevronUp, Eye, HelpCircle, Sparkles } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import type { StructuredVisualAnalysis } from "@/lib/types";

const ANALYSIS_FIELDS: { key: keyof StructuredVisualAnalysis; label: string }[] = [
  { key: "main_subject", label: "Main Subject" },
  { key: "subject_appearance", label: "Subject Appearance" },
  { key: "pose_and_positioning", label: "Pose & Positioning" },
  { key: "clothing_and_accessories", label: "Clothing & Accessories" },
  { key: "background", label: "Background" },
  { key: "environment", label: "Environment" },
  { key: "composition", label: "Composition" },
  { key: "camera_angle", label: "Camera Angle" },
  { key: "lighting", label: "Lighting" },
  { key: "color_palette", label: "Color Palette" },
  { key: "shadows", label: "Shadows" },
  { key: "textures", label: "Textures" },
  { key: "artistic_style", label: "Artistic Style" },
  { key: "photography_style", label: "Photography Style" },
  { key: "mood", label: "Mood" },
  { key: "visual_details", label: "Visual Details" },
];

export function StructuredAnalysisPanel({
  analysis,
  title = "Detailed Image Analysis",
  defaultExpanded = false,
}: {
  analysis: StructuredVisualAnalysis;
  title?: string;
  defaultExpanded?: boolean;
}) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  return (
    <div className="rounded-2xl border border-[#252D3B] bg-[#121722] overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="flex w-full items-center justify-between px-5 py-4 text-left hover:bg-[#171D2B] transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2.5">
          <Eye className="h-4 w-4 text-cyan-400" />
          <span className="text-sm font-semibold text-white">{title}</span>
          <Badge variant="neutral">16 visual dimensions</Badge>
        </div>
        {expanded ? (
          <ChevronUp className="h-4 w-4 text-slate-400" />
        ) : (
          <ChevronDown className="h-4 w-4 text-slate-400" />
        )}
      </button>

      {expanded && (
        <div className="border-t border-[#252D3B] p-5 space-y-6">
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
            {ANALYSIS_FIELDS.map(({ key, label }) => {
              const value = analysis[key];
              if (typeof value !== "string" || !value.trim()) return null;
              return (
                <div
                  key={key}
                  className="rounded-xl border border-[#252D3B] bg-[#0D1119] p-3.5"
                >
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    {label}
                  </p>
                  <p className="mt-1 text-sm text-slate-200 leading-relaxed">{value}</p>
                </div>
              );
            })}
          </div>

          {/* Epistemic separation: Facts vs Uncertain vs Interpretation */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                <Eye className="h-3.5 w-3.5" />
                Observed Visible Facts
              </p>
              {analysis.visible_facts?.length ? (
                <ul className="mt-2 space-y-1 text-xs text-slate-300 list-disc list-inside">
                  {analysis.visible_facts.map((fact, idx) => (
                    <li key={idx}>{fact}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-xs text-slate-500">None itemized.</p>
              )}
            </div>

            <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                <HelpCircle className="h-3.5 w-3.5" />
                Uncertain / Occluded Elements
              </p>
              {analysis.uncertain_elements?.length ? (
                <ul className="mt-2 space-y-1 text-xs text-slate-300 list-disc list-inside">
                  {analysis.uncertain_elements.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-xs text-slate-500">
                  No major visual ambiguities flagged.
                </p>
              )}
            </div>

            <div className="rounded-xl border border-purple-500/20 bg-purple-500/5 p-4">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-purple-300">
                <Sparkles className="h-3.5 w-3.5" />
                Artistic Interpretation
              </p>
              <p className="mt-2 text-xs text-slate-300 leading-relaxed">
                {analysis.artistic_interpretation || "No additional interpretation."}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
