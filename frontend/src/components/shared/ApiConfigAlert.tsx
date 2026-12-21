"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle, KeyRound, Settings } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { PromptForgeApiError } from "@/lib/api";

export function ApiConfigAlert({
  error,
}: {
  error: PromptForgeApiError | string | null;
}) {
  if (!error) return null;

  const isObj = typeof error !== "string";
  const code = isObj ? error.code : "ERROR";
  const message = isObj ? error.message : error;
  const isKeyMissing = code === "API_KEY_MISSING" || code === "PROVIDER_AUTH_ERROR";

  return (
    <div
      role="alert"
      className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 text-sm text-amber-100"
    >
      <div className="flex items-start gap-3">
        {isKeyMissing ? (
          <KeyRound className="h-5 w-5 shrink-0 text-amber-400 mt-0.5" />
        ) : (
          <AlertTriangle className="h-5 w-5 shrink-0 text-amber-400 mt-0.5" />
        )}
        <div className="flex-1 space-y-2">
          <p className="font-semibold text-amber-200">
            {isKeyMissing ? "AI Provider Configuration Required" : "Request Error"}
          </p>
          <p className="text-xs sm:text-sm text-amber-100/90 leading-relaxed">
            {message}
          </p>
          {isKeyMissing && (
            <div className="pt-1 flex flex-wrap items-center gap-3">
              <code className="rounded-lg bg-[#090B10] border border-[#252D3B] px-2.5 py-1 text-xs text-cyan-300">
                NVIDIA_API_KEY=nvapi-... (Railway Variables or backend/.env)
              </code>
              <Button asChild variant="secondary" size="sm">
                <Link href="/settings">
                  <Settings className="h-3.5 w-3.5" />
                  Open Settings & Setup Guide
                </Link>
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
