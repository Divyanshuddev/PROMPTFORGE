"use client";

import React, { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, BookmarkPlus } from "lucide-react";
import { useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { createPromptApi, extractApiError } from "@/lib/api";
import type { TargetPlatform } from "@/lib/types";
import { savePromptSchema, type SavePromptFormValues } from "@/lib/validation";

interface SavePromptModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialPrompt: string;
  defaultTitle?: string;
  defaultCategory?: string;
  defaultPlatform?: TargetPlatform;
  analysisData?: Record<string, unknown> | null;
  imageMetadata?: Record<string, unknown> | null;
  historyId?: string | null;
  onSaved?: () => void;
}

export function SavePromptModal({
  open,
  onOpenChange,
  initialPrompt,
  defaultTitle = "",
  defaultCategory = "General",
  defaultPlatform = "universal",
  analysisData = null,
  imageMetadata = null,
  historyId = null,
  onSaved,
}: SavePromptModalProps) {
  const [serverError, setServerError] = useState<string | null>(null);

  const form = useForm<SavePromptFormValues>({
    resolver: zodResolver(savePromptSchema),
    defaultValues: {
      title: defaultTitle,
      prompt_text: initialPrompt,
      negative_prompt: "",
      category: defaultCategory,
      tagsInput: "",
      target_platform: defaultPlatform,
    },
  });

  useEffect(() => {
    if (open) {
      form.reset({
        title: defaultTitle,
        prompt_text: initialPrompt,
        negative_prompt: "",
        category: defaultCategory,
        tagsInput: "",
        target_platform: defaultPlatform,
      });
    }
  }, [open, initialPrompt, defaultTitle, defaultCategory, defaultPlatform, form]);

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) setServerError(null);
    onOpenChange(nextOpen);
  };

  const onSubmit = async (values: SavePromptFormValues) => {
    setServerError(null);
    try {
      const tags = (values.tagsInput || "")
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);

      await createPromptApi({
        title: values.title,
        prompt_text: values.prompt_text,
        negative_prompt: values.negative_prompt?.trim() || null,
        category: values.category,
        tags,
        target_platform: values.target_platform,
        analysis_data: analysisData,
        image_metadata: imageMetadata,
        history_id: historyId,
      });
      onOpenChange(false);
      onSaved?.();
    } catch (err) {
      setServerError(extractApiError(err).message);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Save to Prompt Library</DialogTitle>
          <DialogDescription>
            Store this prompt with a category, tags, and linked analysis metadata.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">Title</label>
            <Input
              placeholder="e.g. Moody Studio Espresso Portrait"
              {...form.register("title")}
            />
            {form.formState.errors.title && (
              <p className="mt-1 text-xs text-red-400">{form.formState.errors.title.message}</p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">Category</label>
              <select
                {...form.register("category")}
                className="h-10 w-full rounded-xl border border-[#252D3B] bg-[#090B10] px-3 text-sm text-slate-100"
              >
                <option value="General">General</option>
                <option value="Portrait">Portrait</option>
                <option value="Product">Product</option>
                <option value="Subject Transform">Subject Transform</option>
                <option value="Cinematic">Cinematic</option>
                <option value="Photography">Photography</option>
                <option value="Concept Art">Concept Art</option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Target Platform
              </label>
              <select
                {...form.register("target_platform")}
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
            <Input
              placeholder="e.g. rim-light, editorial, 85mm"
              {...form.register("tagsInput")}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">Prompt</label>
            <Textarea rows={5} {...form.register("prompt_text")} />
            {form.formState.errors.prompt_text && (
              <p className="mt-1 text-xs text-red-400">
                {form.formState.errors.prompt_text.message}
              </p>
            )}
          </div>

          {serverError && (
            <p className="text-xs text-red-400">{serverError}</p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <BookmarkPlus className="h-4 w-4" />
                  Save Prompt
                </>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
