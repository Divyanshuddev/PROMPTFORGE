"use client";

import React, { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  BookmarkPlus,
  Check,
  Copy,
  Download,
  Info,
  Loader2,
  ShieldAlert,
  Sparkles,
  UserCheck,
  Wand2,
} from "lucide-react";
import { useForm, useWatch } from "react-hook-form";

import { ApiConfigAlert } from "@/components/shared/ApiConfigAlert";
import { ImageUploadZone } from "@/components/shared/ImageUploadZone";
import { DEFAULT_VISION_MODELS, ModelSelector } from "@/components/shared/ModelSelector";
import { PlatformOptimizerPanel } from "@/components/shared/PlatformOptimizerPanel";
import { SavePromptModal } from "@/components/shared/SavePromptModal";
import { StructuredAnalysisPanel } from "@/components/shared/StructuredAnalysisPanel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { extractApiError, transformSubjectApi, type PromptForgeApiError } from "@/lib/api";
import { consumePendingTransformFiles } from "@/lib/pending-upload";
import { loadPreferences } from "@/lib/preferences";
import type { StyleStrength, TransformationMode, TransformResponse } from "@/lib/types";
import { cn, downloadTextFile } from "@/lib/utils";
import { transformationFormSchema, type TransformationFormValues } from "@/lib/validation";

const MODE_OPTIONS: {
  id: TransformationMode;
  title: string;
  description: string;
}[] = [
  {
    id: "preserve_subject_transfer_style",
    title: "Preserve Subject, Transfer Style",
    description:
      "Keep your subject's recognizable features while transferring Image A's lighting, mood, color grading, and environment.",
  },
  {
    id: "recreate_reference",
    title: "Recreate Reference",
    description:
      "Describe Image A as faithfully as possible while applying any optional customizations below.",
  },
  {
    id: "replace_subject",
    title: "Replace Subject",
    description:
      "Keep Image A's complete scene, framing, and lighting setup, replacing its original subject with Image B.",
  },
  {
    id: "creative_transformation",
    title: "Creative Transformation",
    description:
      "Blend Image B into Image A's aesthetic with heavy priority on your natural-language creative instructions.",
  },
];

const STRENGTH_OPTIONS: { id: StyleStrength; label: string; hint: string }[] = [
  { id: "subtle", label: "Subtle", hint: "Light mood & color touch" },
  { id: "balanced", label: "Balanced", hint: "Harmonized style & identity" },
  { id: "strong", label: "Strong", hint: "Full aesthetic transfer" },
];

export default function SubjectTransformationPage() {
  const [referenceFile, setReferenceFile] = useState<File | null>(null);
  const [subjectFile, setSubjectFile] = useState<File | null>(null);
  const [saveThumbnails, setSaveThumbnails] = useState(false);
  const [selectedModel, setSelectedModel] = useState(DEFAULT_VISION_MODELS[0].id);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<TransformResponse | null>(null);
  const [editablePrompt, setEditablePrompt] = useState("");
  const [error, setError] = useState<PromptForgeApiError | null>(null);
  const [copied, setCopied] = useState(false);
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const form = useForm<TransformationFormValues>({
    resolver: zodResolver(transformationFormSchema),
    defaultValues: {
      mode: "preserve_subject_transfer_style",
      style_strength: "balanced",
      subject_description: "",
      background_changes: "",
      lighting_preferences: "",
      color_preferences: "",
      camera_angle: "",
      aspect_ratio: "",
      additional_instructions: "",
    },
  });

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const prefs = loadPreferences();
      setSaveThumbnails(prefs.saveThumbnailsInHistory);
      if (prefs.defaultVisionModel) {
        setSelectedModel(prefs.defaultVisionModel);
      }
      form.setValue("mode", prefs.defaultTransformationMode);
      form.setValue("style_strength", prefs.defaultStyleStrength);

      const pending = consumePendingTransformFiles();
      if (pending.reference) setReferenceFile(pending.reference);
      if (pending.subject) setSubjectFile(pending.subject);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [form]);

  const currentMode = useWatch({ control: form.control, name: "mode" });
  const currentStrength = useWatch({ control: form.control, name: "style_strength" });
  const aspectRatioWatch = useWatch({ control: form.control, name: "aspect_ratio" });

  const onSubmit = async (values: TransformationFormValues) => {
    if (!referenceFile || !subjectFile) {
      setError({
        name: "PromptForgeApiError",
        code: "MISSING_IMAGES",
        message: "Please upload both Image A (Style / Reference) and Image B (Subject Image).",
      });
      return;
    }

    setLoading(true);
    setUploadProgress(0);
    setError(null);
    try {
      const res = await transformSubjectApi(
        {
          referenceImage: referenceFile,
          subjectImage: subjectFile,
          values,
          saveThumbnails,
          model: selectedModel,
        },
        (pct) => setUploadProgress(pct)
      );
      setResult(res);
      setEditablePrompt(res.generated_prompt);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
      setUploadProgress(null);
    }
  };

  const handleCopy = async () => {
    if (!editablePrompt.trim()) return;
    await navigator.clipboard.writeText(editablePrompt);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownload = () => {
    if (!editablePrompt.trim()) return;
    downloadTextFile("promptforge-subject-transform.txt", editablePrompt);
  };

  return (
    <div className="space-y-6">
      <div>
        <Badge variant="default" className="mb-2">
          <Wand2 className="h-3 w-3" />
          Flagship Feature • Two-Image Synthesis
        </Badge>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
          Subject Transformation
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Transfer the lighting, composition, color grading, and atmosphere of Image A onto your subject in Image B.
        </p>
      </div>

      <ApiConfigAlert error={error} />

      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        {/* Dual Image Uploaders */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Image A — Style / Reference Image</CardTitle>
                <Badge variant="cyan">Visual Style Source</Badge>
              </div>
              <CardDescription>
                Provides lighting, camera angle, composition, color palette, environment, and mood.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ImageUploadZone
                compact
                file={referenceFile}
                onFileSelect={setReferenceFile}
                uploadProgress={uploadProgress}
                disabled={loading}
                label="Upload Style / Reference Image (A)"
                sublabel="Cinematic portrait, product shot, or artistic reference"
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Image B — Subject Image</CardTitle>
                <Badge variant="default">Identity Source</Badge>
              </div>
              <CardDescription>
                The person, product, animal, or object to place into the transformed scene.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ImageUploadZone
                compact
                file={subjectFile}
                onFileSelect={setSubjectFile}
                uploadProgress={uploadProgress}
                disabled={loading}
                label="Upload Subject Image (B)"
                sublabel="Your subject photo whose identity & form will be adapted"
              />
            </CardContent>
          </Card>
        </div>

        {/* Transformation Modes & Style Strength */}
        <Card>
          <CardHeader>
            <CardTitle>Transformation Mode & Style Strength</CardTitle>
            <CardDescription>
              Choose how Image A and Image B should be combined into the final generation prompt.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {MODE_OPTIONS.map((opt) => {
                const selected = currentMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => form.setValue("mode", opt.id)}
                    className={cn(
                      "rounded-xl border p-4 text-left transition-all cursor-pointer",
                      selected
                        ? "border-cyan-400/60 bg-gradient-to-br from-purple-600/15 to-cyan-500/10"
                        : "border-[#252D3B] bg-[#0D1119] hover:border-slate-600"
                    )}
                  >
                    <p className="text-sm font-semibold text-white">{opt.title}</p>
                    <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                      {opt.description}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Strength Selector */}
            <div>
              <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-400">
                Reference Style Influence Strength
              </label>
              <div className="grid grid-cols-3 gap-3">
                {STRENGTH_OPTIONS.map((s) => {
                  const selected = currentStrength === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => form.setValue("style_strength", s.id)}
                      className={cn(
                        "rounded-xl border px-3 py-2.5 text-center transition-all cursor-pointer",
                        selected
                          ? "border-purple-400/70 bg-purple-500/15 text-white"
                          : "border-[#252D3B] bg-[#0D1119] text-slate-300 hover:border-slate-600"
                      )}
                    >
                      <span className="block text-sm font-medium">{s.label}</span>
                      <span className="block text-[11px] text-slate-400">{s.hint}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Additional Customization Fields */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Subject Description Override
                </label>
                <Input
                  placeholder="e.g. Keep blue denim jacket, calm expression"
                  {...form.register("subject_description")}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Background Changes
                </label>
                <Input
                  placeholder="e.g. Rainy Tokyo street instead of studio wall"
                  {...form.register("background_changes")}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Lighting Preferences
                </label>
                <Input
                  placeholder="e.g. Warm golden-hour rim light"
                  {...form.register("lighting_preferences")}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Color Preferences
                </label>
                <Input
                  placeholder="e.g. Teal shadows, muted film highlights"
                  {...form.register("color_preferences")}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Camera Angle
                </label>
                <Input
                  placeholder="e.g. Low-angle 50mm medium shot"
                  {...form.register("camera_angle")}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Aspect Ratio
                </label>
                <select
                  {...form.register("aspect_ratio")}
                  className="h-10 w-full rounded-xl border border-[#252D3B] bg-[#090B10] px-3 text-sm text-slate-100"
                >
                  <option value="">Match Reference / Unspecified</option>
                  <option value="1:1">1:1</option>
                  <option value="4:5">4:5</option>
                  <option value="3:4">3:4</option>
                  <option value="16:9">16:9</option>
                  <option value="9:16">9:16</option>
                  <option value="3:2">3:2</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Additional Creative Instructions
              </label>
              <Textarea
                rows={2}
                placeholder="Describe any extra adjustments, props, wardrobe tweaks, or atmosphere..."
                {...form.register("additional_instructions")}
              />
            </div>

            <ModelSelector
              value={selectedModel}
              onChange={setSelectedModel}
              disabled={loading}
            />

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pt-2 border-t border-[#252D3B]">
              <label className="flex items-center gap-2.5 text-xs text-slate-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={saveThumbnails}
                  onChange={(e) => setSaveThumbnails(e.target.checked)}
                  className="h-4 w-4 rounded border-[#252D3B] bg-[#090B10] accent-cyan-500"
                />
                <span>Save small preview thumbnails in History (opt-in)</span>
              </label>

              <Button
                type="submit"
                size="lg"
                disabled={loading || !referenceFile || !subjectFile}
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Synthesizing Transformation Prompt...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Generate Adapted Prompt
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>

      {/* Output Section */}
      {result && (
        <div className="space-y-6">
          {/* Honest Identity Preservation Guidance */}
          <div className="rounded-2xl border border-cyan-500/30 bg-cyan-500/10 p-4">
            <div className="flex items-start gap-3">
              <ShieldAlert className="h-5 w-5 shrink-0 text-cyan-300 mt-0.5" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-cyan-200">
                  Identity Preservation & Reference Image Guidance
                </p>
                <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                  {result.identity_preservation_guidance}
                </p>
              </div>
            </div>
          </div>

          {/* Generated Prompt Card */}
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle>Adapted Generation Prompt</CardTitle>
                  <CardDescription>
                    Editable final prompt combining Reference style with Subject attributes.
                  </CardDescription>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Badge variant="cyan">{result.mode.replaceAll("_", " ")}</Badge>
                  <Badge variant="default">Strength: {result.style_strength}</Badge>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <Textarea
                rows={7}
                value={editablePrompt}
                onChange={(e) => setEditablePrompt(e.target.value)}
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={handleCopy}>
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy Prompt
                      </>
                    )}
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={handleDownload}>
                    <Download className="h-3.5 w-3.5" />
                    Download TXT
                  </Button>
                </div>
                <div className="flex items-center gap-2">
                  {savedNotice && (
                    <span className="text-xs text-emerald-400">Saved to Library</span>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setSaveModalOpen(true)}
                  >
                    <BookmarkPlus className="h-3.5 w-3.5" />
                    Save Prompt
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Subject Image Summary + Reference Image Analysis */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <UserCheck className="h-4 w-4 text-purple-400" />
                Extracted Subject Identity (Image B)
              </CardTitle>
              <CardDescription>
                Separated explicitly from the Reference Image&apos;s visual style.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="rounded-xl border border-[#252D3B] bg-[#0D1119] p-3.5">
                <p className="text-[11px] font-semibold uppercase text-slate-400">Subject Type</p>
                <p className="mt-1 text-sm text-slate-200">{result.subject_analysis.subject_type}</p>
              </div>
              <div className="rounded-xl border border-[#252D3B] bg-[#0D1119] p-3.5">
                <p className="text-[11px] font-semibold uppercase text-slate-400">Defining Features</p>
                <p className="mt-1 text-sm text-slate-200">
                  {result.subject_analysis.defining_features}
                </p>
              </div>
              <div className="rounded-xl border border-[#252D3B] bg-[#0D1119] p-3.5">
                <p className="text-[11px] font-semibold uppercase text-slate-400">Appearance Details</p>
                <p className="mt-1 text-sm text-slate-200">
                  {result.subject_analysis.appearance_details}
                </p>
              </div>
              <div className="rounded-xl border border-[#252D3B] bg-[#0D1119] p-3.5">
                <p className="text-[11px] font-semibold uppercase text-slate-400">
                  Clothing / Surface
                </p>
                <p className="mt-1 text-sm text-slate-200">
                  {result.subject_analysis.clothing_or_surface}
                </p>
              </div>
              {result.subject_analysis.uncertain_elements?.length > 0 && (
                <div className="md:col-span-2 flex items-start gap-2 rounded-xl border border-amber-500/20 bg-amber-500/5 p-3 text-xs text-amber-200">
                  <Info className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>
                    Uncertain subject details: {result.subject_analysis.uncertain_elements.join("; ")}
                  </span>
                </div>
              )}
            </CardContent>
          </Card>

          <StructuredAnalysisPanel
            analysis={result.reference_analysis}
            title="Reference Style Breakdown (Image A)"
            defaultExpanded={false}
          />

          <PlatformOptimizerPanel
            sourcePrompt={editablePrompt}
            defaultAspectRatio={aspectRatioWatch || ""}
            includeSubjectReferenceNote={true}
          />
        </div>
      )}

      <SavePromptModal
        open={saveModalOpen}
        onOpenChange={setSaveModalOpen}
        initialPrompt={editablePrompt}
        defaultTitle={
          subjectFile
            ? `Transform: ${subjectFile.name.replace(/\.[^.]+$/, "")}`
            : "Subject Transformation Prompt"
        }
        defaultCategory="Subject Transform"
        analysisData={
          result
            ? {
                reference_analysis: result.reference_analysis,
                subject_analysis: result.subject_analysis,
              }
            : null
        }
        imageMetadata={
          result
            ? {
                reference_image: result.reference_image,
                subject_image: result.subject_image,
              }
            : null
        }
        historyId={result?.history_id ?? null}
        onSaved={() => {
          setSavedNotice(true);
          setTimeout(() => setSavedNotice(false), 2500);
        }}
      />
    </div>
  );
}
