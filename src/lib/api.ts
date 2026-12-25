import type {
  EvaluationResult,
  FinancialAdviceResult,
  FinancialInputs,
  LeanCanvasData,
  MarketAnalysisInput,
  MarketAnalysisResult,
  PitchDeckResult,
  PitchSlide,
  RealityCheckResult,
  StartupIdeaInput,
} from "../types";

export class ApiClientError extends Error {
  code: string;
  status: number;

  constructor(message: string, code = "REQUEST_FAILED", status = 500) {
    super(message);
    this.name = "ApiClientError";
    this.code = code;
    this.status = status;
  }
}

async function postAi<T>(action: string, payload: unknown): Promise<T> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 90000);
  let response: Response;
  try {
    response = await fetch(`/api/ai/${action}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new ApiClientError(
        "The AI request timed out before finishing. Please try again with shorter inputs or retry in a moment.",
        "TIMEOUT",
        504
      );
    }
    throw new ApiClientError(
      "Unable to reach the PitchPilot AI backend server. Ensure the server is running and check your network connection.",
      "NETWORK_ERROR",
      0
    );
  } finally {
    clearTimeout(timeoutId);
  }

  let json: { ok?: boolean; data?: T; error?: string; code?: string } | null = null;
  try {
    json = await response.json();
  } catch {
    throw new ApiClientError(
      `Unexpected response from server (HTTP ${response.status}).`,
      "BAD_RESPONSE",
      response.status
    );
  }

  if (!response.ok || !json?.ok || !json.data) {
    throw new ApiClientError(
      json?.error || `AI request failed with status ${response.status}.`,
      json?.code || "API_ERROR",
      response.status
    );
  }

  return json.data;
}

export async function checkBackendHealth(): Promise<{
  ok: boolean;
  geminiConfigured: boolean;
  runtime: string;
}> {
  const response = await fetch("/api/health");
  if (!response.ok) {
    throw new ApiClientError(`Health check failed (HTTP ${response.status}).`, "HEALTH_FAILED", response.status);
  }
  const data = await response.json();
  return {
    ok: data.status === "ok",
    geminiConfigured: Boolean(data.geminiConfigured),
    runtime: String(data.runtime || "server"),
  };
}

export const aiApi = {
  evaluateIdea(idea: StartupIdeaInput) {
    return postAi<EvaluationResult>("evaluate", { idea });
  },

  generateLeanCanvas(idea: StartupIdeaInput, evaluation?: EvaluationResult) {
    return postAi<LeanCanvasData>("leanCanvas", { idea, evaluation });
  },

  regenerateLeanCanvasSection(
    idea: StartupIdeaInput,
    sectionKey: string,
    sectionTitle: string,
    currentCanvas: Record<string, string>,
    guidance?: string
  ) {
    return postAi<{ content: string; note: string }>("leanCanvasSection", {
      idea,
      sectionKey,
      sectionTitle,
      currentCanvas,
      guidance,
    });
  },

  runRealityCheck(
    idea: StartupIdeaInput,
    timeframeDays: 7 | 14,
    evaluation?: EvaluationResult,
    leanCanvas?: LeanCanvasData
  ) {
    return postAi<RealityCheckResult>("realityCheck", {
      idea,
      timeframeDays,
      evaluation,
      leanCanvas,
    });
  },

  analyzeMarket(input: MarketAnalysisInput) {
    return postAi<MarketAnalysisResult>("marketAnalysis", input);
  },

  generatePitchDeck(params: {
    idea: StartupIdeaInput;
    evaluation?: EvaluationResult;
    leanCanvas?: LeanCanvasData;
    marketAnalysis?: MarketAnalysisResult;
    financialSummary?: Record<string, unknown>;
    currency: string;
  }) {
    return postAi<PitchDeckResult>("pitchDeck", params);
  },

  regeneratePitchSlide(
    idea: StartupIdeaInput,
    slideNumber: number,
    category: string,
    currentSlide: Pick<PitchSlide, "title" | "subtitle" | "bullets">,
    guidance?: string
  ) {
    return postAi<Pick<PitchSlide, "title" | "subtitle" | "bullets" | "speakerNotes" | "dataNote">>(
      "pitchSlide",
      { idea, slideNumber, category, currentSlide, guidance }
    );
  },

  interpretFinancials(params: {
    idea?: Partial<StartupIdeaInput>;
    currency: string;
    inputs: FinancialInputs;
    costBreakdowns?: Record<string, unknown>;
    calculatedMetrics: Record<string, unknown>;
  }) {
    return postAi<FinancialAdviceResult>("financialAdvice", params);
  },
};
