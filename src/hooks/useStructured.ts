/**
 * Hook for managing structured output state and operations
 */

import { useState } from "react";
import { generateObject } from "ai";
import { z } from "zod";
import {
  prepareWebLLMSession,
} from "@/lib/ai/webllm-session";
import { ModelPreset, buildDomainSystemPrompt } from "@/lib/ai/models";
import { logger } from "@/lib/utils/logger";

const GENERATE_TIMEOUT_MS = 90_000;

interface UseStructuredProps {
  selectedPreset: ModelPreset;
  effectiveSystemPrompt: string;
  webLLMSupported: boolean | null;
  setModelLoading: (loading: boolean) => void;
  setModelProgress: (progress: number) => void;
  setIsProcessing: (processing: boolean) => void;
  isFeatureDisabled: boolean;
  incrementQueryCount: () => void;
}

export function useStructured({
  selectedPreset,
  effectiveSystemPrompt,
  webLLMSupported,
  setModelLoading,
  setModelProgress,
  setIsProcessing,
  incrementQueryCount,
}: UseStructuredProps) {
  const [structuredPrompt, setStructuredPrompt] = useState(
    "Generate a 3-step launch plan for a small product.",
  );
  const [structuredResult, setStructuredResult] = useState<object | null>(null);
  const [structuredError, setStructuredError] = useState<string>("");
  const [structuredLoading, setStructuredLoading] = useState(false);
  const [copySuccess, setCopySuccess] = useState(false);

  async function runStructured() {
    // AUTH DISABLED: no query cap, so the limit gate below is removed.
    // if (isFeatureDisabled) {
    //   setStructuredError("You've reached the limit of 10 queries. Please login to continue using all features.");
    //   return;
    // }

    if (!webLLMSupported) {
      setStructuredError("WebGPU/WebLLM not supported in this browser. Please use a browser that supports WebGPU.");
      return;
    }
    
    incrementQueryCount();
    
    setStructuredError("");
    setStructuredResult(null);
    setStructuredLoading(true);
    setIsProcessing(true);
    setCopySuccess(false);

    try {
      setModelLoading(true);
      setModelProgress(1);
      let model;
      try {
        model = await prepareWebLLMSession(selectedPreset.modelId, (progress) => {
          const pct = Math.round(progress.progress * 100);
          setModelProgress(Math.max(1, Math.min(100, pct)));
        });
      } finally {
        setModelLoading(false);
      }

      const baseSystemPrompt = effectiveSystemPrompt?.trim()?.length
        ? effectiveSystemPrompt
        : buildDomainSystemPrompt(selectedPreset.domain, false);
      
      const userPrompt = structuredPrompt || "Generate a concise plan with 3 steps.";
      const enhancedPrompt = `${userPrompt}

Respond with a JSON object containing:
- "title": a brief title (string)
- "summary": a summary description (string)
- "steps": an array of objects, each with "name" (string) and "detail" (string)

Return ONLY valid JSON, no other text.`;

      const structuredSchema = z.object({
        title: z.string(),
        summary: z.string(),
        steps: z.array(
          z.object({
            name: z.string(),
            detail: z.string(),
          }),
        ),
      });

      let result: Awaited<ReturnType<typeof generateObject>> | null = null;
      let lastError: Error | null = null;
      const maxRetries = 2;
      
      for (let attempt = 0; attempt <= maxRetries; attempt++) {
        // Object generation is non-streaming, so an unbounded run leaves the UI on a
        // spinner for as long as the model keeps emitting tokens. Cap the output and
        // give each attempt a deadline.
        const attemptController = new AbortController();
        const attemptTimeout = setTimeout(() => attemptController.abort(), GENERATE_TIMEOUT_MS);
        try {
          result = await generateObject({
            model,
            system: baseSystemPrompt,
            prompt: enhancedPrompt,
            schema: structuredSchema,
            maxOutputTokens: 700,
            abortSignal: attemptController.signal,
          });
          break;
        } catch (error) {
          lastError = error as Error;
          if (attempt < maxRetries) {
            await new Promise(resolve => setTimeout(resolve, 500));
            continue;
          }
          throw error;
        } finally {
          clearTimeout(attemptTimeout);
        }
      }
      
      if (!result) {
        throw lastError || new Error("Failed to generate structured output");
      }

      setStructuredResult(result.object as object);
      setIsProcessing(false);
      setStructuredLoading(false);
    } catch (error) {
      setStructuredResult(null);
      setStructuredLoading(false);
      setIsProcessing(false);
      const errorMessage = (error as Error).message || "Failed to generate JSON";
      
      if (errorMessage.includes("aborted") || errorMessage.includes("Abort")) {
        setStructuredError(
          "The model took too long to produce JSON. Try a shorter prompt or a smaller model."
        );
      } else if (errorMessage.includes("did not match schema") || errorMessage.includes("No object generated")) {
        setStructuredError(
          "The model's response didn't match the expected format. Please try again with a simpler or more specific prompt."
        );
      } else {
        setStructuredError(errorMessage);
      }
      
      logger.error("Structured JSON generation error:", error);
    }
  }

  function copyStructuredJSON() {
    if (!structuredResult) return;
    
    const jsonString = JSON.stringify(structuredResult, null, 2);
    navigator.clipboard.writeText(jsonString).then(() => {
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 2000);
    }).catch((error) => {
      logger.error('Failed to copy:', error);
      setStructuredError("Failed to copy to clipboard");
    });
  }

  function downloadStructuredJSON() {
    if (!structuredResult) return;
    
    const jsonString = JSON.stringify(structuredResult, null, 2);
    const blob = new Blob([jsonString], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, -5);
    const filename = `structured-output-${timestamp}.json`;
    
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  return {
    structuredPrompt,
    setStructuredPrompt,
    structuredResult,
    structuredError,
    structuredLoading,
    copySuccess,
    runStructured,
    copyStructuredJSON,
    downloadStructuredJSON,
  };
}

