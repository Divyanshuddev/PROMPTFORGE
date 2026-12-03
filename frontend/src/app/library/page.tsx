"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Bookmark,
  Check,
  Copy,
  Edit3,
  Eye,
  Plus,
  Search,
  Tag,
  Trash2,
  Wand2,
} from "lucide-react";

import { ApiConfigAlert } from "@/components/shared/ApiConfigAlert";
import { PlatformOptimizerPanel } from "@/components/shared/PlatformOptimizerPanel";
import { SavePromptModal } from "@/components/shared/SavePromptModal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  deletePromptApi,
  extractApiError,
  fetchPrompts,
  updatePromptApi,
  type PromptForgeApiError,
} from "@/lib/api";
import type { SavedPrompt, TargetPlatform } from "@/lib/types";
import { formatDateTime } from "@/lib/utils";

export default function PromptLibraryPage() {
  const [items, setItems] = useState<SavedPrompt[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 12;

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [activeTag, setActiveTag] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<PromptForgeApiError | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<SavedPrompt | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editPrompt, setEditPrompt] = useState("");
  const [editNegative, setEditNegative] = useState("");
  const [editCategory, setEditCategory] = useState("General");
  const [editTags, setEditTags] = useState("");
  const [editPlatform, setEditPlatform] = useState<TargetPlatform>("universal");
  const [savingEdit, setSavingEdit] = useState(false);

  const [inspecting, setInspecting] = useState<SavedPrompt | null>(null);
  const [optimizingPrompt, setOptimizingPrompt] = useState<SavedPrompt | null>(null);

  const loadPrompts = useCallback(async () => {
    try {
      const res = await fetchPrompts({
        page,
        page_size: pageSize,
        search: search.trim() || undefined,
        category: category !== "all" ? category : undefined,
        tag: activeTag.trim() || undefined,
      });
      setItems(res.items);
      setTotal(res.total);
      setCategories(res.categories);
      setError(null);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [page, search, category, activeTag]);

  useEffect(() => {
    let active = true;
    fetchPrompts({
      page,
      page_size: pageSize,
      search: search.trim() || undefined,
      category: category !== "all" ? category : undefined,
      tag: activeTag.trim() || undefined,
    })
      .then((res) => {
        if (!active) return;
        setItems(res.items);
        setTotal(res.total);
        setCategories(res.categories);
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
  }, [page, search, category, activeTag]);

  const handleCopy = async (item: SavedPrompt) => {
    await navigator.clipboard.writeText(item.prompt_text);
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  const handleDelete = async (id: string) => {
    try {
      await deletePromptApi(id);
      loadPrompts();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const openEdit = (item: SavedPrompt) => {
    setEditing(item);
    setEditTitle(item.title);
    setEditPrompt(item.prompt_text);
    setEditNegative(item.negative_prompt || "");
    setEditCategory(item.category);
    setEditTags(item.tags.join(", "));
    setEditPlatform(item.target_platform);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSavingEdit(true);
    try {
      await updatePromptApi(editing.id, {
        title: editTitle,
        prompt_text: editPrompt,
        negative_prompt: editNegative.trim() || null,
        category: editCategory,
        tags: editTags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        target_platform: editPlatform,
      });
      setEditing(null);
      loadPrompts();
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setSavingEdit(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Badge variant="cyan" className="mb-2">
            <Bookmark className="h-3 w-3" />
            Prompt Library
          </Badge>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Saved Prompts & Templates
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Search, tag, edit, inspect analysis metadata, and optimize your curated prompts.
          </p>
        </div>
        <Button type="button" onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          New Prompt
        </Button>
      </div>

      <ApiConfigAlert error={error} />

      {/* Search & Filters */}
      <Card>
        <CardContent className="p-4 flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search prompts by title, text, or category..."
              className="pl-10"
            />
          </div>

          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-[#252D3B] bg-[#090B10] px-3 text-sm text-slate-100 md:w-48"
          >
            <option value="all">All Categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          {activeTag && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                setActiveTag("");
                setPage(1);
              }}
            >
              Tag: #{activeTag} ×
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Grid */}
      {loading ? (
        <p className="py-12 text-center text-sm text-slate-400">Loading prompt library...</p>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="py-14 text-center space-y-3">
            <p className="text-base font-medium text-slate-200">No saved prompts found</p>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              Save prompts from Image to Prompt or Subject Transformation, or create a new prompt directly.
            </p>
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              Create Your First Prompt
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {items.map((item) => {
            const thumb =
              typeof item.image_metadata?.thumbnail_base64 === "string"
                ? item.image_metadata.thumbnail_base64
                : null;
            return (
              <Card key={item.id} className="flex flex-col justify-between">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      {thumb && (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={thumb}
                          alt={item.title}
                          className="h-12 w-12 shrink-0 rounded-lg border border-[#252D3B] object-cover"
                        />
                      )}
                      <div className="min-w-0">
                        <CardTitle className="truncate">{item.title}</CardTitle>
                        <CardDescription className="mt-1 flex flex-wrap items-center gap-2">
                          <Badge variant="default">{item.category}</Badge>
                          <Badge variant="cyan">{item.target_platform}</Badge>
                        </CardDescription>
                      </div>
                    </div>
                    <span className="shrink-0 text-[11px] text-slate-500">
                      {formatDateTime(item.updated_at)}
                    </span>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
                  <p className="line-clamp-4 rounded-xl border border-[#252D3B] bg-[#0D1119] p-3 text-xs sm:text-sm text-slate-200 leading-relaxed">
                    {item.prompt_text}
                  </p>

                  {item.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {item.tags.map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => {
                            setActiveTag(t);
                            setPage(1);
                          }}
                          className="inline-flex items-center gap-1 rounded-full border border-[#252D3B] bg-[#171D2B] px-2.5 py-0.5 text-[11px] text-slate-300 hover:border-cyan-500/40 cursor-pointer"
                        >
                          <Tag className="h-2.5 w-2.5 text-cyan-400" />
                          {t}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#252D3B]">
                    <div className="flex flex-wrap gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleCopy(item)}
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
                        variant="outline"
                        size="sm"
                        onClick={() => setOptimizingPrompt(item)}
                      >
                        <Wand2 className="h-3.5 w-3.5" />
                        Optimize
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setInspecting(item)}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Details
                      </Button>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => openEdit(item)}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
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
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {total > pageSize && (
        <div className="flex items-center justify-between pt-2">
          <p className="text-xs text-slate-400">
            Page {page} of {totalPages} ({total} prompts)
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

      {/* Create Modal */}
      <SavePromptModal
        open={createOpen}
        onOpenChange={setCreateOpen}
        initialPrompt=""
        onSaved={loadPrompts}
      />

      {/* Edit Modal */}
      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Saved Prompt</DialogTitle>
            <DialogDescription>Update prompt text, category, tags, or platform.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveEdit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">Title</label>
              <Input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">Category</label>
                <Input
                  value={editCategory}
                  onChange={(e) => setEditCategory(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">Platform</label>
                <select
                  value={editPlatform}
                  onChange={(e) => setEditPlatform(e.target.value as TargetPlatform)}
                  className="h-10 w-full rounded-xl border border-[#252D3B] bg-[#090B10] px-3 text-sm text-slate-100"
                >
                  <option value="universal">Universal</option>
                  <option value="openai">OpenAI</option>
                  <option value="midjourney">Midjourney</option>
                  <option value="stable_diffusion">Stable Diffusion</option>
                  <option value="flux">FLUX</option>
                  <option value="other">Other</option>
                </select>
              </div>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Tags (comma-separated)
              </label>
              <Input value={editTags} onChange={(e) => setEditTags(e.target.value)} />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">Prompt</label>
              <Textarea
                rows={5}
                value={editPrompt}
                onChange={(e) => setEditPrompt(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Negative Prompt (Optional)
              </label>
              <Textarea
                rows={2}
                value={editNegative}
                onChange={(e) => setEditNegative(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={savingEdit}>
                {savingEdit ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Details Modal */}
      <Dialog open={inspecting !== null} onOpenChange={(o) => !o && setInspecting(null)}>
        <DialogContent>
          {inspecting && (
            <>
              <DialogHeader>
                <DialogTitle>{inspecting.title}</DialogTitle>
                <DialogDescription>
                  Created {formatDateTime(inspecting.created_at)} • Category: {inspecting.category}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="rounded-xl border border-[#252D3B] bg-[#090B10] p-4 text-sm text-slate-200 whitespace-pre-wrap">
                  {inspecting.prompt_text}
                </div>
                {inspecting.analysis_data && (
                  <div>
                    <p className="mb-1.5 text-xs font-semibold uppercase text-slate-400">
                      Linked Analysis Metadata
                    </p>
                    <pre className="max-h-64 overflow-auto rounded-xl border border-[#252D3B] bg-[#090B10] p-3 text-xs text-slate-300">
                      {JSON.stringify(inspecting.analysis_data, null, 2)}
                    </pre>
                  </div>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Platform Optimizer Modal */}
      <Dialog
        open={optimizingPrompt !== null}
        onOpenChange={(o) => !o && setOptimizingPrompt(null)}
      >
        <DialogContent className="max-w-3xl">
          {optimizingPrompt && (
            <>
              <DialogHeader>
                <DialogTitle>Optimize: {optimizingPrompt.title}</DialogTitle>
                <DialogDescription>
                  Adapt this saved prompt for your target AI image generator.
                </DialogDescription>
              </DialogHeader>
              <PlatformOptimizerPanel sourcePrompt={optimizingPrompt.prompt_text} />
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
