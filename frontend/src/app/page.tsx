"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Bookmark,
  Camera,
  Cpu,
  Image as ImageIcon,
  Layers,
  Palette,
  Plus,
  ScanSearch,
  Sparkles,
  Wand2,
  Zap,
} from "lucide-react";

import { ApiConfigAlert } from "@/components/shared/ApiConfigAlert";
import { ImageUploadZone } from "@/components/shared/ImageUploadZone";
import { Button } from "@/components/ui/button";
import {
  extractApiError,
  fetchDashboardStats,
  fetchHistory,
  type PromptForgeApiError,
} from "@/lib/api";
import { setPendingAnalyzeFile, setPendingTransformFiles } from "@/lib/pending-upload";
import type { DashboardStats, HistoryItem } from "@/lib/types";
import { cn, formatDateTime } from "@/lib/utils";

type WorkflowTab = "analyze" | "transform" | "optimize";

export default function DashboardPage() {
  const router = useRouter();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recentHistory, setRecentHistory] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<PromptForgeApiError | null>(null);
  const [workflowTab, setWorkflowTab] = useState<WorkflowTab>("transform");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [s, h] = await Promise.all([
          fetchDashboardStats(),
          fetchHistory({ page: 1, page_size: 6 }),
        ]);
        if (!active) return;
        setStats(s);
        setRecentHistory(h.items);
        setError(null);
      } catch (err) {
        if (active) setError(extractApiError(err));
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const handleGoAnalyze = () => {
    if (!selectedFile) return;
    setPendingAnalyzeFile(selectedFile);
    router.push("/analyze");
  };

  const handleGoTransformAsRef = () => {
    if (!selectedFile) return;
    setPendingTransformFiles({ reference: selectedFile });
    router.push("/transform");
  };

  const handleGoTransformAsSubject = () => {
    if (!selectedFile) return;
    setPendingTransformFiles({ subject: selectedFile });
    router.push("/transform");
  };

  const totalAnalyses = stats?.total_analyses ?? 0;
  const reverseCount = stats?.image_to_prompt_count ?? 0;
  const transformCount = stats?.transformation_count ?? 0;
  const reverseShare =
    totalAnalyses > 0 ? Math.round((reverseCount / totalAnalyses) * 100) : 50;

  const shortModelLabel = stats?.active_vision_model
    ? stats.active_vision_model.includes("nemotron-3-nano-omni")
      ? "Nemotron Omni"
      : stats.active_vision_model.includes("gemini")
      ? stats.active_vision_model
          .replace("gemini-", "Gemini ")
          .replace("-flash", " Flash")
      : stats.active_vision_model.includes("gemma-4-31b")
      ? "Gemma 4 31B"
      : stats.active_vision_model.includes("nemotron")
      ? "Nemotron VL"
      : stats.active_vision_model.split("/").pop()?.replace(":free", "") || "Vision AI"
    : "Nemotron Omni";

  return (
    <div className="space-y-6">
      {error && <ApiConfigAlert error={error} />}

      {stats && !stats.openai_configured && (
        <ApiConfigAlert
          error={{
            name: "PromptForgeApiError",
            code: "API_KEY_MISSING",
            message:
              "NVIDIA_API_KEY (or GEMINI_API_KEY / OPENROUTER_API_KEY / OPENAI_API_KEY) is not configured. Add a key in Railway Variables or backend/.env to run live vision analysis.",
          }}
        />
      )}

      {/* Reference-inspired 2-column composition: Center Bento Workspace + Right Activity Feed */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* CENTER WORKSPACE */}
        <div className="xl:col-span-8 space-y-5">
          {/* Top Hero Showcase (Upload Thumbnail Frame + Editorial Title + Quick Action Circles) */}
          <div className="rounded-3xl border border-white/[0.1] bg-gradient-to-br from-white/[0.08] via-white/[0.03] to-transparent p-5 sm:p-6 backdrop-blur-xl">
            <div className="grid grid-cols-1 gap-6 md:grid-cols-12 md:items-center">
              <div className="md:col-span-5">
                <ImageUploadZone
                  compact
                  file={selectedFile}
                  onFileSelect={setSelectedFile}
                  maxSizeMb={stats?.max_upload_size_mb ?? 10}
                  label="Drop reference image"
                  sublabel="JPG, PNG, WebP • Instant launch"
                />
              </div>

              <div className="md:col-span-7 space-y-4">
                {/* Circular Top Pill Actions (inspired by reference + and share pills) */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Link
                      href="/analyze"
                      title="Image to Prompt"
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/[0.08] text-slate-200 hover:bg-white/[0.16] transition-colors"
                    >
                      <Plus className="h-4 w-4" />
                    </Link>
                    <Link
                      href="/transform"
                      title="Subject Transformation"
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/[0.08] text-cyan-300 hover:bg-white/[0.16] transition-colors"
                    >
                      <Wand2 className="h-3.5 w-3.5" />
                    </Link>
                    <span className="ml-1 text-xs font-medium text-slate-300">
                      Open-Source • No Login
                    </span>
                  </div>
                </div>

                <div>
                  <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white leading-tight">
                    PromptForge{" "}
                    <span className="font-normal italic text-cyan-300">
                      Reverse Studio
                    </span>
                  </h1>
                  <p className="mt-1.5 text-sm text-slate-300/90 leading-relaxed">
                    Extract 16-dimension visual DNA, transfer style onto your subject, and adapt prompts for any AI generator.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  <Button
                    type="button"
                    size="sm"
                    disabled={!selectedFile}
                    onClick={handleGoAnalyze}
                  >
                    <ScanSearch className="h-3.5 w-3.5" />
                    Analyze Image
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={!selectedFile}
                    onClick={handleGoTransformAsRef}
                  >
                    Reference (A)
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={!selectedFile}
                    onClick={handleGoTransformAsSubject}
                  >
                    Subject (B)
                  </Button>
                </div>
              </div>
            </div>
          </div>

          {/* Bento Row 1: Two Wide Luminous Accent Cards (Purple & Cyan Theme) */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Cyan-Sky Bento Card */}
            <div className="rounded-3xl bg-gradient-to-br from-[#67E8F9] via-[#38BDF8] to-[#22D3EE] p-5 text-[#090D16] shadow-lg shadow-cyan-950/25 flex flex-col justify-between min-h-[156px]">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#090D16]/75">
                  Analyses
                </span>
                <Link
                  href="/history"
                  aria-label="Open history"
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-black/10 text-[#090D16] hover:bg-black/20 transition-colors"
                >
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
              </div>

              <div className="mt-2 flex items-baseline gap-3">
                <ScanSearch className="h-6 w-6 shrink-0 self-center text-[#090D16]/85" />
                <span className="text-4xl font-bold tracking-tight">
                  {loading ? "—" : totalAnalyses}
                </span>
                <div className="text-xs font-medium leading-snug text-[#090D16]/80">
                  <p>{reverseCount} reverse prompts</p>
                  <p>{transformCount} subject transforms</p>
                </div>
              </div>

              {/* Progress / Ratio bar matching reference Progress card */}
              <div className="mt-4">
                <div className="h-1.5 w-full rounded-full bg-black/15 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#090D16]/80 transition-all duration-300"
                    style={{ width: `${reverseShare}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Lavender-Purple Bento Card */}
            <div className="rounded-3xl bg-gradient-to-br from-[#C4B5FD] via-[#A78BFA] to-[#8B5CF6] p-5 text-[#090D16] shadow-lg shadow-purple-950/30 flex flex-col justify-between min-h-[156px]">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#090D16]/75">
                  Saved Prompts
                </span>
                <Link
                  href="/library"
                  aria-label="Open prompt library"
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-black/10 text-[#090D16] hover:bg-black/20 transition-colors"
                >
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
              </div>

              <div className="mt-2 flex items-baseline gap-3">
                <Bookmark className="h-6 w-6 shrink-0 self-center text-[#090D16]/85" />
                <span className="text-4xl font-bold tracking-tight">
                  {loading ? "—" : stats?.saved_prompts_count ?? 0}
                </span>
              </div>

              <div className="mt-3 text-xs font-medium text-[#090D16]/80">
                <p>Tagged, searchable & exportable prompts</p>
                <p className="font-bold text-[#090D16]">Ready for any AI generator</p>
              </div>
            </div>
          </div>

          {/* Bento Row 2: Three Compact Bento Cards (matching Level / Streak / Badges row) */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {/* Tile 1: Vision Engine */}
            <div className="rounded-3xl bg-gradient-to-br from-[#A5B4FC] to-[#818CF8] p-5 text-[#090D16] flex flex-col justify-between min-h-[164px]">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#090D16]/75">
                  Vision AI
                </span>
                <Link
                  href="/settings"
                  aria-label="Open settings"
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-black/10 text-[#090D16] hover:bg-black/20 transition-colors"
                >
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="my-2 flex items-center gap-2">
                <Cpu className="h-5 w-5 shrink-0 text-[#090D16]/85" />
                <span className="text-xl font-bold tracking-tight truncate">
                  {shortModelLabel}
                </span>
              </div>
              <div className="text-[11px] font-medium text-[#090D16]/80 space-y-0.5">
                <p>OpenRouter Vision Pipeline</p>
                <p className="font-bold text-[#090D16]">
                  {stats?.openai_configured ? "Connected • 3 Models" : "API Key Required"}
                </p>
              </div>
            </div>

            {/* Tile 2: Transform Modes */}
            <div className="rounded-3xl bg-gradient-to-br from-[#6EE7B7] to-[#2DD4BF] p-5 text-[#090D16] flex flex-col justify-between min-h-[164px]">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#090D16]/75">
                  Transform
                </span>
                <Link
                  href="/transform"
                  aria-label="Open subject transformation"
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-black/10 text-[#090D16] hover:bg-black/20 transition-colors"
                >
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="my-2 flex items-baseline gap-2">
                <Zap className="h-5 w-5 shrink-0 self-center text-[#090D16]/85" />
                <span className="text-3xl font-bold tracking-tight">4</span>
                <span className="text-xs font-semibold text-[#090D16]/75">Modes</span>
              </div>
              <div className="text-[11px] font-medium text-[#090D16]/80 space-y-0.5">
                <p>Style Transfer • Recreate</p>
                <p className="font-bold text-[#090D16]">Replace • Creative</p>
              </div>
            </div>

            {/* Tile 3: Platform Badges (matching 2x3 icon grid in reference) */}
            <div className="rounded-3xl bg-gradient-to-br from-[#93C5FD] to-[#7DD3FC] p-5 text-[#090D16] flex flex-col justify-between min-h-[164px]">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#090D16]/75">
                  Adapters
                </span>
                <Link
                  href="/analyze"
                  aria-label="Open optimizer"
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-black/10 text-[#090D16] hover:bg-black/20 transition-colors"
                >
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2.5 place-items-center text-[#090D16]/85">
                <div className="flex flex-col items-center gap-0.5" title="OpenAI">
                  <Sparkles className="h-5 w-5" />
                  <span className="text-[9px] font-bold">OpenAI</span>
                </div>
                <div className="flex flex-col items-center gap-0.5" title="Midjourney">
                  <Palette className="h-5 w-5" />
                  <span className="text-[9px] font-bold">MJ</span>
                </div>
                <div className="flex flex-col items-center gap-0.5" title="Stable Diffusion">
                  <Layers className="h-5 w-5" />
                  <span className="text-[9px] font-bold">SDXL</span>
                </div>
                <div className="flex flex-col items-center gap-0.5" title="FLUX">
                  <Camera className="h-5 w-5" />
                  <span className="text-[9px] font-bold">FLUX</span>
                </div>
                <div className="flex flex-col items-center gap-0.5" title="Universal">
                  <ScanSearch className="h-5 w-5" />
                  <span className="text-[9px] font-bold">Univ</span>
                </div>
                <div className="flex flex-col items-center gap-0.5" title="Other">
                  <Wand2 className="h-5 w-5" />
                  <span className="text-[9px] font-bold">Other</span>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Segmented Control Card (matching Leaderboard card in reference) */}
          <div className="rounded-3xl border border-white/[0.1] bg-[#0B0F17]/80 p-5 backdrop-blur-xl">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-base font-semibold text-white">Studio Workflows</h2>

              <div className="inline-flex rounded-full border border-white/[0.08] bg-white/[0.05] p-1">
                {(
                  [
                    { id: "analyze", label: "Reverse Prompt" },
                    { id: "transform", label: "Subject Transform" },
                    { id: "optimize", label: "Adapters" },
                  ] as { id: WorkflowTab; label: string }[]
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setWorkflowTab(tab.id)}
                    className={cn(
                      "rounded-full px-3.5 py-1 text-xs font-medium transition-all cursor-pointer",
                      workflowTab === tab.id
                        ? "bg-white/[0.16] text-white shadow-sm"
                        : "text-slate-400 hover:text-slate-200"
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-white/[0.06] bg-white/[0.03] p-4">
              {workflowTab === "analyze" && (
                <>
                  <div>
                    <p className="text-sm font-semibold text-white">
                      Image to Prompt (16-Dimension Analysis)
                    </p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      Extracts lighting, shadows, camera angle, textures, and observable facts into an editable prompt.
                    </p>
                  </div>
                  <Button asChild size="sm" className="shrink-0">
                    <Link href="/analyze">Open Analyzer</Link>
                  </Button>
                </>
              )}

              {workflowTab === "transform" && (
                <>
                  <div>
                    <p className="text-sm font-semibold text-white">
                      Flagship: Two-Image Subject Transformation
                    </p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      Combine Reference Image (A) lighting & style with Subject Image (B) identity + custom instructions.
                    </p>
                  </div>
                  <Button asChild size="sm" className="shrink-0">
                    <Link href="/transform">Open Transform</Link>
                  </Button>
                </>
              )}

              {workflowTab === "optimize" && (
                <>
                  <div>
                    <p className="text-sm font-semibold text-white">
                      Universal Platform Optimizer
                    </p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      Format prompts cleanly for OpenAI, Midjourney, Stable Diffusion, FLUX, or universal generators.
                    </p>
                  </div>
                  <Button asChild size="sm" className="shrink-0">
                    <Link href="/library">Open Library</Link>
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT ACTIVITY COLUMN (matching reference right-hand Activity stacked glass cards) */}
        <div className="xl:col-span-4 space-y-4">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-base font-semibold text-white">Recent Activity</h2>
            <Link
              href="/history"
              className="text-xs font-medium text-cyan-300 hover:text-cyan-200 transition-colors"
            >
              View all
            </Link>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-24 rounded-2xl border border-white/[0.08] bg-white/[0.04] animate-pulse"
                />
              ))}
            </div>
          ) : recentHistory.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/[0.12] bg-white/[0.03] p-6 text-center space-y-2">
              <ImageIcon className="h-6 w-6 mx-auto text-slate-500" />
              <p className="text-sm font-medium text-slate-200">No activity yet</p>
              <p className="text-xs text-slate-400">
                Upload an image on the left or launch Subject Transformation to see your recent prompts here.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {recentHistory.map((item) => (
                <div
                  key={item.id}
                  className="group rounded-2xl border border-white/[0.1] bg-white/[0.055] hover:bg-white/[0.09] backdrop-blur-md p-4 transition-all duration-150"
                >
                  <div className="flex items-start gap-3">
                    {item.thumbnail_base64 ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={item.thumbnail_base64}
                        alt={item.original_filename}
                        className="h-10 w-10 shrink-0 rounded-full border border-white/15 object-cover"
                      />
                    ) : (
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-purple-500/30 to-cyan-500/30 border border-white/15 text-cyan-200">
                        {item.analysis_type === "subject_transformation" ? (
                          <Wand2 className="h-4 w-4" />
                        ) : (
                          <ScanSearch className="h-4 w-4" />
                        )}
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-xs font-semibold text-white">
                          {item.original_filename}
                        </p>
                        <span className="shrink-0 text-[11px] text-slate-400">
                          {formatDateTime(item.created_at).split(",")[0]}
                        </span>
                      </div>

                      <p className="mt-1 line-clamp-2 text-xs text-slate-300/90 leading-relaxed">
                        {item.generated_prompt}
                      </p>

                      <div className="mt-2.5 flex items-center justify-between">
                        <span className="text-[11px] font-medium text-purple-300/90">
                          {item.analysis_type === "subject_transformation"
                            ? "Subject Transform"
                            : "Image to Prompt"}
                        </span>
                        <Link
                          href={`/history?open=${item.id}`}
                          className="text-[11px] font-semibold text-slate-300 hover:text-cyan-300 transition-colors"
                        >
                          Open →
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
