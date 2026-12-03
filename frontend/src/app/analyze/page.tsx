"use client";

import React, { useEffect, useState } from "react";
import {
  BookmarkPlus,
  Check,
  Copy,
  Download,
  Loader2,
  Maximize2,
  Minimize2,
  RefreshCw,
  ScanSearch,
  Sparkles,
  Wand2,
} from "lucide-react";

import { ApiConfigAlert } from "@/components/shared/ApiConfigAlert";
import { ImageUploadZone } from "@/components/shared/ImageUploadZone";
import { DEFAULT_VISION_MODELS, ModelSelector } from "@/components/shared/ModelSelector";
import { PlatformOptimizerPanel } from "@/components/shared/PlatformOptimizerPanel";
import { SavePromptModal } from "@/components/shared/SavePromptModal";
import { StructuredAnalysisPanel } from "@/components/shared/StructuredAnalysisPanel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import {
  analyzeImageApi,
  extractApiError,
  refinePromptApi,
  type PromptForgeApiError,
} from "@/lib/api";
import { consumePendingAnalyzeFile } from "@/lib/pending-upload";
import { loadPreferences } from "@/lib/preferences";
import type { AnalyzeResponse, PromptAction } from "@/lib/types";
import { downloadTextFile } from "@/lib/utils";

export default function AnalyzePage() {
  const [file, setFile] = useState<File | null>(null);
  const [saveThumbnail, setSaveThumbnail] = useState(false);
  const [selectedModel, setSelectedModel] = useState(DEFAULT_VISION_MODELS[0].id);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [refiningAction, setRefiningAction] = useState<PromptAction | null>(null);
  const [result, setResult] = useState<AnalyzeResponse | null>(null);
  const [editablePrompt, setEditablePrompt] = useState("");
  const [error, setError] = useState<PromptForgeApiError | null>(null);
  const [copied, setCopied] = useState(false);
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [saveToast, setSaveToast] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const prefs = loadPreferences();
      setSaveThumbnail(prefs.saveThumbnailsInHistory);
      if (prefs.defaultVisionModel) {
        setSelectedModel(prefs.defaultVisionModel);
      }
      const pending = consumePendingAnalyzeFile();
      if (pending) {
        setFile(pending);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const handleAnalyze = async () => {
    if (!file) return;
    setAnalyzing(true);
    setUploadProgress(0);
    setError(null);
    try {
      const res = await analyzeImageApi(file, {
        saveThumbnail,
        model: selectedModel,
        onProgress: (pct) => setUploadProgress(pct),
      });
      setResult(res);
      setEditablePrompt(res.generated_prompt);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setAnalyzing(false);
      setUploadProgress(null);
    }
  };

  const handleRefine = async (action: PromptAction) => {
    if (!editablePrompt.trim()) return;
    setRefiningAction(action);
    setError(null);
    try {
      const res = await refinePromptApi({
        prompt: editablePrompt,
        action,
        analysis: result?.analysis,
        model: selectedModel,
      });
      setEditablePrompt(res.prompt);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setRefiningAction(null);
    }
  };

  const handleCopy = async () => {
    if (!editablePrompt.trim()) return;
    await navigator.clipboard.writeText(editablePrompt);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadTxt = () => {
    if (!editablePrompt.trim()) return;
    const baseName = file?.name.replace(/\.[^.]+$/, "") || "promptforge-analysis";
    downloadTextFile(`${baseName}-prompt.txt`, editablePrompt);
  };

  return (
    <div className="space-y-6">
      <div>
        <Badge variant="cyan" className="mb-2">
          <ScanSearch className="h-3 w-3" />
          Image to Prompt
        </Badge>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
          Reverse-Engineer Reference Image
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Upload an image, inspect its 16-dimension visual breakdown, and refine or export the extracted prompt.
        </p>
      </div>

      <ApiConfigAlert error={error} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Step 1 & 2: Upload & Analyze */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>1. Upload Reference Image</CardTitle>
            <CardDescription>
              Images are validated by content and processed ephemerally.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <ImageUploadZone
              file={file}
              onFileSelect={(f) => {
                setFile(f);
                setError(null);
              }}
              uploadProgress={uploadProgress}
              disabled={analyzing}
            />

            <ModelSelector
              value={selectedModel}
              onChange={setSelectedModel}
              disabled={analyzing}
            />

            <label className="flex items-center gap-2.5 text-xs text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={saveThumbnail}
                onChange={(e) => setSaveThumbnail(e.target.checked)}
                className="h-4 w-4 rounded border-[#252D3B] bg-[#090B10] accent-cyan-500"
              />
              <span>Save a small preview thumbnail in History (opt-in)</span>
            </label>

            <Button
              type="button"
              size="lg"
              className="w-full"
              disabled={!file || analyzing}
              onClick={handleAnalyze}
            >
              {analyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Analyzing Image with Vision AI...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Analyze Image
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        {/* Step 6 & 7: Editable Prompt + Controls */}
        <Card className="lg:col-span-7">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>2. Generated Image Prompt</CardTitle>
                <CardDescription>
                  Edit directly or use AI refinements to adjust detail and length.
                </CardDescription>
              </div>
              {result && (
                <Badge variant="success">
                  {result.provider} • {result.model}
                </Badge>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <Textarea
              rows={8}
              value={editablePrompt}
              onChange={(e) => setEditablePrompt(e.target.value)}
              placeholder="Upload an image and click 'Analyze Image' to generate a detailed prompt..."
            />

            {/* Refinement Actions */}
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={!editablePrompt.trim() || refiningAction !== null}
                onClick={() => handleRefine("regenerate")}
              >
                {refiningAction === "regenerate" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                Regenerate
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={!editablePrompt.trim() || refiningAction !== null}
                onClick={() => handleRefine("improve")}
              >
                {refiningAction === "improve" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Wand2 className="h-3.5 w-3.5" />
                )}
                Improve Prompt
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={!editablePrompt.trim() || refiningAction !== null}
                onClick={() => handleRefine("shorten")}
              >
                {refiningAction === "shorten" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Minimize2 className="h-3.5 w-3.5" />
                )}
                Make Shorter
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={!editablePrompt.trim() || refiningAction !== null}
                onClick={() => handleRefine("expand")}
              >
                {refiningAction === "expand" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" />
                )}
                Make More Detailed
              </Button>
            </div>

            {/* Export & Save Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#252D3B]">
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!editablePrompt.trim()}
                  onClick={handleCopy}
                >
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
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!editablePrompt.trim()}
                  onClick={handleDownloadTxt}
                >
                  <Download className="h-3.5 w-3.5" />
                  Download TXT
                </Button>
              </div>

              <div className="flex items-center gap-2">
                {saveToast && (
                  <span className="text-xs text-emerald-400">Saved to Library</span>
                )}
                <Button
                  type="button"
                  size="sm"
                  disabled={!editablePrompt.trim()}
                  onClick={() => setSaveModalOpen(true)}
                >
                  <BookmarkPlus className="h-3.5 w-3.5" />
                  Save Prompt
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Expandable 16-Dimension Analysis */}
      {result && (
        <StructuredAnalysisPanel
          analysis={result.analysis}
          title={`Detailed Image Analysis (${result.image.width}×${result.image.height} ${result.image.format})`}
          defaultExpanded={false}
        />
      )}

      {/* Universal Platform Optimizer */}
      {editablePrompt.trim() && (
        <PlatformOptimizerPanel sourcePrompt={editablePrompt} />
      )}

      <SavePromptModal
        open={saveModalOpen}
        onOpenChange={setSaveModalOpen}
        initialPrompt={editablePrompt}
        defaultTitle={file ? `Analysis: ${file.name.replace(/\.[^.]+$/, "")}` : "Image Analysis Prompt"}
        defaultCategory="Photography"
        analysisData={result ? (result.analysis as unknown as Record<string, unknown>) : null}
        imageMetadata={result ? (result.image as unknown as Record<string, unknown>) : null}
        historyId={result?.history_id ?? null}
        onSaved={() => {
          setSaveToast(true);
          setTimeout(() => setSaveToast(false), 2500);
        }}
      />
    </div>
  );
}
