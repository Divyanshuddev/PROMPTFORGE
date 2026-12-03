"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  BookmarkPlus,
  Check,
  Clock,
  Copy,
  Eye,
  History as HistoryIcon,
  Image as ImageIcon,
  Trash2,
} from "lucide-react";

import { ApiConfigAlert } from "@/components/shared/ApiConfigAlert";
import { PlatformOptimizerPanel } from "@/components/shared/PlatformOptimizerPanel";
import { SavePromptModal } from "@/components/shared/SavePromptModal";
import { StructuredAnalysisPanel } from "@/components/shared/StructuredAnalysisPanel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  deleteHistoryItem,
  extractApiError,
  fetchHistory,
  fetchHistoryItem,
  type PromptForgeApiError,
} from "@/lib/api";
import type { HistoryItem, StructuredVisualAnalysis } from "@/lib/types";
import { formatBytes, formatDateTime } from "@/lib/utils";

function HistoryContent() {
  const searchParams = useSearchParams();
  const openId = searchParams.get("open");

  const [items, setItems] = useState<HistoryItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const [filterType, setFilterType] = useState<string>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<PromptForgeApiError | null>(null);

  const [selected, setSelected] = useState<HistoryItem | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [saveModalItem, setSaveModalItem] = useState<HistoryItem | null>(null);

  const loadHistory = useCallback(async () => {
    try {
      const res = await fetchHistory({
        page,
        page_size: pageSize,
        analysis_type: filterType !== "all" ? filterType : undefined,
      });
      setItems(res.items);
      setTotal(res.total);
      setError(null);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [page, filterType]);

  useEffect(() => {
    let active = true;
    fetchHistory({
      page,
      page_size: pageSize,
      analysis_type: filterType !== "all" ? filterType : undefined,
    })
      .then((res) => {
        if (!active) return;
        setItems(res.items);
        setTotal(res.total);
        setError(null);
      })
      .catch((err) => {
        if (active) setError(extractApiError(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [page, filterType]);

  useEffect(() => {
    if (!openId) return;
    fetchHistoryItem(openId)
      .then(setSelected)
      .catch(() => {
        // Ignore if item was deleted
      });
  }, [openId]);

  const handleDelete = async (id: string) => {
    try {
      await deleteHistoryItem(id);
      if (selected?.id === id) setSelected(null);
      loadHistory();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const handleCopy = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const extractStructuredAnalysis = (item: HistoryItem): StructuredVisualAnalysis | null => {
    const raw = item.structured_analysis;
    if (!raw) return null;
    if ("reference_analysis" in raw && raw.reference_analysis && typeof raw.reference_analysis === "object") {
      return raw.reference_analysis as StructuredVisualAnalysis;
    }
    if ("main_subject" in raw) {
      return raw as unknown as StructuredVisualAnalysis;
    }
    return null;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Badge variant="default" className="mb-2">
            <HistoryIcon className="h-3 w-3" />
            Analysis & Transformation History
          </Badge>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Generation History
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Review past image reverse-prompts and subject transformations, open details, or save to your library.
          </p>
        </div>

        <select
          value={filterType}
          onChange={(e) => {
            setFilterType(e.target.value);
            setPage(1);
          }}
          className="h-10 rounded-xl border border-[#252D3B] bg-[#121722] px-3.5 text-sm text-slate-100"
        >
          <option value="all">All Types</option>
          <option value="image_to_prompt">Image to Prompt</option>
          <option value="subject_transformation">Subject Transformation</option>
        </select>
      </div>

      <ApiConfigAlert error={error} />

      {loading ? (
        <p className="py-12 text-center text-sm text-slate-400">Loading history...</p>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="py-14 text-center space-y-2">
            <p className="text-base font-medium text-slate-200">No history records found</p>
            <p className="text-xs text-slate-400">
              Completed analyses and transformations will appear here automatically.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <Card key={item.id}>
              <CardContent className="p-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-4 min-w-0">
                  {item.thumbnail_base64 ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={item.thumbnail_base64}
                      alt={item.original_filename}
                      className="h-16 w-16 shrink-0 rounded-xl border border-[#252D3B] object-cover"
                    />
                  ) : (
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-[#252D3B] bg-[#0D1119] text-slate-500">
                      <ImageIcon className="h-6 w-6" />
                    </div>
                  )}

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-semibold text-white">
                        {item.original_filename}
                        {item.secondary_filename ? ` + ${item.secondary_filename}` : ""}
                      </p>
                      <Badge
                        variant={
                          item.analysis_type === "subject_transformation" ? "default" : "cyan"
                        }
                      >
                        {item.analysis_type === "subject_transformation"
                          ? "Subject Transform"
                          : "Image to Prompt"}
                      </Badge>
                    </div>
                    <p className="line-clamp-2 text-xs text-slate-300 leading-relaxed">
                      {item.generated_prompt}
                    </p>
                    <p className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {formatDateTime(item.created_at)}
                      </span>
                      <span>
                        {item.image_width}×{item.image_height} {item.image_format} •{" "}
                        {formatBytes(item.file_size_bytes)}
                      </span>
                      <span>{item.model}</span>
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleCopy(item.id, item.generated_prompt)}
                  >
                    {copiedId === item.id ? (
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
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => setSelected(item)}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Open Details
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    onClick={() => handleDelete(item.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {total > pageSize && (
        <div className="flex items-center justify-between pt-2">
          <p className="text-xs text-slate-400">
            Page {page} of {totalPages} ({total} records)
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Previous
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}

      {/* History Details Modal */}
      <Dialog open={selected !== null} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="max-w-4xl">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle className="flex flex-wrap items-center gap-2">
                  <span>{selected.original_filename}</span>
                  {selected.secondary_filename && (
                    <span className="text-slate-400">+ {selected.secondary_filename}</span>
                  )}
                </DialogTitle>
                <DialogDescription>
                  {formatDateTime(selected.created_at)} • {selected.provider} ({selected.model})
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-5">
                {(selected.thumbnail_base64 || selected.secondary_thumbnail_base64) && (
                  <div className="flex flex-wrap gap-3">
                    {selected.thumbnail_base64 && (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={selected.thumbnail_base64}
                        alt={selected.original_filename}
                        className="h-32 rounded-xl border border-[#252D3B] object-cover"
                      />
                    )}
                    {selected.secondary_thumbnail_base64 && (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={selected.secondary_thumbnail_base64}
                        alt={selected.secondary_filename || "Subject"}
                        className="h-32 rounded-xl border border-[#252D3B] object-cover"
                      />
                    )}
                  </div>
                )}

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase text-slate-400">
                      Generated Prompt
                    </span>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleCopy(selected.id, selected.generated_prompt)}
                      >
                        <Copy className="h-3.5 w-3.5" />
                        Copy
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => setSaveModalItem(selected)}
                      >
                        <BookmarkPlus className="h-3.5 w-3.5" />
                        Save to Library
                      </Button>
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#252D3B] bg-[#090B10] p-4 text-sm text-slate-200 whitespace-pre-wrap">
                    {selected.generated_prompt}
                  </div>
                </div>

                {extractStructuredAnalysis(selected) && (
                  <StructuredAnalysisPanel
                    analysis={extractStructuredAnalysis(selected)!}
                    defaultExpanded={true}
                  />
                )}

                <PlatformOptimizerPanel
                  sourcePrompt={selected.generated_prompt}
                  includeSubjectReferenceNote={
                    selected.analysis_type === "subject_transformation"
                  }
                />
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <SavePromptModal
        open={saveModalItem !== null}
        onOpenChange={(o) => !o && setSaveModalItem(null)}
        initialPrompt={saveModalItem?.generated_prompt || ""}
        defaultTitle={
          saveModalItem
            ? `Saved: ${saveModalItem.original_filename.replace(/\.[^.]+$/, "")}`
            : ""
        }
        defaultCategory={
          saveModalItem?.analysis_type === "subject_transformation"
            ? "Subject Transform"
            : "Photography"
        }
        analysisData={saveModalItem?.structured_analysis ?? null}
        imageMetadata={
          saveModalItem
            ? {
                filename: saveModalItem.original_filename,
                thumbnail_base64: saveModalItem.thumbnail_base64,
              }
            : null
        }
        historyId={saveModalItem?.id ?? null}
      />
    </div>
  );
}

export default function HistoryPage() {
  return (
    <Suspense
      fallback={<p className="py-12 text-center text-sm text-slate-400">Loading history...</p>}
    >
      <HistoryContent />
    </Suspense>
  );
}
