"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { ImagePlus, RefreshCw, Trash2, UploadCloud, AlertCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn, formatBytes } from "@/lib/utils";
import { DEFAULT_MAX_UPLOAD_MB, validateImageFile } from "@/lib/validation";

interface ImageUploadZoneProps {
  label?: string;
  sublabel?: string;
  file: File | null;
  onFileSelect: (file: File | null) => void;
  uploadProgress?: number | null;
  maxSizeMb?: number;
  compact?: boolean;
  disabled?: boolean;
}

export function ImageUploadZone({
  label = "Upload Reference Image",
  sublabel = "Drag & drop or browse JPG, JPEG, PNG, or WebP",
  file,
  onFileSelect,
  uploadProgress = null,
  maxSizeMb = DEFAULT_MAX_UPLOAD_MB,
  compact = false,
  disabled = false,
}: ImageUploadZoneProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const previewUrl = useMemo(() => {
    if (!file) return null;
    return URL.createObjectURL(file);
  }, [file]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleCandidate = (candidate: File | null | undefined) => {
    if (!candidate) return;
    const validation = validateImageFile(candidate, maxSizeMb);
    if (!validation.valid) {
      setError(validation.error);
      return;
    }
    setError(null);
    onFileSelect(candidate);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (disabled) return;
    const dropped = e.dataTransfer.files?.[0];
    handleCandidate(dropped);
  };

  const triggerBrowse = () => {
    if (!disabled) {
      inputRef.current?.click();
    }
  };

  const handleRemove = () => {
    setError(null);
    if (inputRef.current) inputRef.current.value = "";
    onFileSelect(null);
  };

  return (
    <div className="space-y-2.5">
      <input
        id={inputId}
        ref={inputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
        className="hidden"
        disabled={disabled}
        onChange={(e) => {
          handleCandidate(e.target.files?.[0]);
        }}
      />

      {!file || !previewUrl ? (
        <div
          role="button"
          tabIndex={0}
          onClick={triggerBrowse}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              triggerBrowse();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            if (!disabled) setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={cn(
            "group relative flex flex-col items-center justify-center rounded-2xl border-2 border-dashed transition-all duration-150 cursor-pointer text-center backdrop-blur-md",
            compact ? "min-h-[190px] p-4" : "min-h-[250px] p-8",
            isDragging
              ? "border-cyan-400 bg-cyan-500/15"
              : "border-white/[0.15] bg-black/25 hover:border-cyan-400/45 hover:bg-white/[0.06]",
            disabled && "opacity-60 cursor-not-allowed"
          )}
        >
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl border border-white/[0.12] bg-white/[0.07] text-cyan-300 group-hover:scale-105 transition-transform">
            <UploadCloud className="h-5 w-5" />
          </div>
          <p className="text-sm font-semibold text-white">{label}</p>
          <p className="mt-1 text-xs text-slate-400 max-w-xs">{sublabel}</p>
          <p className="mt-2 text-[11px] text-slate-500">
            Max {maxSizeMb} MB • JPG, JPEG, PNG, WebP
          </p>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="mt-4"
            onClick={(e) => {
              e.stopPropagation();
              triggerBrowse();
            }}
          >
            <ImagePlus className="h-3.5 w-3.5" />
            Browse File
          </Button>
        </div>
      ) : (
        <div className="rounded-2xl border border-white/[0.12] bg-black/30 backdrop-blur-md overflow-hidden">
          <div
            className={cn(
              "relative w-full bg-black/40 flex items-center justify-center overflow-hidden",
              compact ? "h-48" : "h-64"
            )}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewUrl}
              alt={file.name}
              className="max-h-full max-w-full object-contain"
            />
          </div>

          {uploadProgress !== null && uploadProgress > 0 && uploadProgress <= 100 && (
            <div className="h-1.5 w-full bg-[#171D2B]">
              <div
                className="h-full bg-gradient-to-r from-purple-500 to-cyan-400 transition-all duration-150"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 border-t border-[#252D3B]">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-white">{file.name}</p>
              <p className="text-xs text-slate-400">
                {formatBytes(file.size)}
                {uploadProgress !== null && uploadProgress > 0
                  ? ` • Upload ${uploadProgress}%`
                  : ""}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={disabled}
                onClick={triggerBrowse}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Replace
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={disabled}
                onClick={handleRemove}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove
              </Button>
            </div>
          </div>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
          <AlertCircle className="h-4 w-4 shrink-0 text-red-400 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
