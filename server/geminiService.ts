import { GoogleGenAI } from "@google/genai";
import { z } from "zod";

const MODEL_NAME = "gemini-helium";

export class ApiServiceError extends Error {
  statusCode: number;
  code: string;

  constructor(message: string, statusCode = 500, code = "INTERNAL_ERROR") {
    super(message);
    this.name = "ApiServiceError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== "MY_GEMINI_API_KEY");
}

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    throw new ApiServiceError(
      "GEMINI_API_KEY is not configured on the server. Set GEMINI_API_KEY in your environment variables (or Settings > Secrets) and retry.",
      503,
      "API_KEY_MISSING"
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

const CANONICAL_DIMENSIONS = [
  "Problem relevance",
  "Solution effectiveness",
  "Target audience clarity",
  "Uniqueness and differentiation",
  "Technical feasibility",
  "Business feasibility",
  "Scalability potential",
  "Potential risks",
] as const;

const CANONICAL_SLIDE_CATEGORIES = [
  "Title Slide",
  "Problem Statement",
  "Proposed Solution",
  "Product Overview",
  "Target Market",
  "Market Opportunity",
  "Business Model",
  "Competitor Analysis",
  "Competitive Advantage",
  "Marketing and Growth Strategy",
  "Financial Overview",
  "Future Roadmap",
  "Closing Slide",
] as const;

const GENERAL_INSTRUCTION = `You are PitchPilot AI, an analytical startup development consultant and adversarial due-diligence partner.

CORE OPERATING RULES:
1. Be analytical, constructive, evidence-conscious, and intensely practical.
2. NEVER automatically agree with or flatter the founder. Surface real flaws, operational bottlenecks, and hard trade-offs.
3. NEVER fabricate market statistics, real company revenues, customer counts, partnerships, testimonials, or investment commitments.
4. Explicitly distinguish between:
   - [Fact] — directly supplied by the founder or retrieved from verified web search notes.
   - [Assumption] — unverified belief about customer demand, willingness to pay, behavior, or advantage.
   - [Estimate] — rough planning figure or directional judgment requiring field validation.
5. Anchor every paragraph, score explanation, question, and recommendation directly to the user's specific startup idea, industry, target audience, geographic market (city/country norms, trust patterns, payment habits, infrastructure), starting budget, and current stage.
6. Zero generic startup clichés (avoid vague phrases like "leverage social media", "build an MVP", "focus on customer satisfaction", or "scale aggressively"). Name exact channels, concrete user actions, measurable pass/fail thresholds, and local operational realities.
7. When critical input information is missing, call it out explicitly instead of inventing details.
8. Return strictly valid JSON matching the requested schema with no markdown fences or commentary outside JSON.`;

const SYSTEM_INSTRUCTIONS = {
  evaluate: `${GENERAL_INSTRUCTION}

ROLE: Critical Startup Idea Evaluator & Venture Screening Analyst.
Score the startup across EXACTLY these 8 dimensions in this exact order:
1. Problem relevance
2. Solution effectiveness
3. Target audience clarity
4. Uniqueness and differentiation
5. Technical feasibility
6. Business feasibility
7. Scalability potential
8. Potential risks (higher score = lower unmanaged risk / stronger mitigation; explain clearly)

SCORING CALIBRATION (ANTI-INFLATION):
- 0–39: Severe structural flaw, unclear problem, or high infeasibility relative to stated budget/stage.
- 40–59: Early, under-specified, or heavily assumption-dependent; major unanswered questions.
- 60–74: Coherent concept with clear target user and plausible mechanism, but notable competitive, economic, or execution risks.
- 75–89: Exceptionally well-scoped with realistic unit economics, sharp differentiation, and stage-appropriate wedge. (Rare for raw ideas.)
- 90–100: Reserve strictly for ideas backed by exceptional specificity, defensibility, and validated evidence.

For each dimension, set evidenceStatus accurately ("based_on_input", "assumption", or "estimate") and write 2 concise sentences tying the score directly to the founder's actual product, audience, geography, and budget.
Include:
- overallScore consistent with the mean of the 8 dimensions (no inflated bonus points).
- criticalBlindSpot: the single biggest overlooked failure mode specific to this startup.
- disclaimer: clearly state that scores are AI-generated analytical assessments based solely on submitted inputs, not scientifically validated success probabilities.
- Exactly 3 major strengths, 3 major weaknesses, 3–5 concrete potential challenges (geography/domain specific), 4–5 actionable improvement recommendations, and 4–5 ordered next steps.`,

  leanCanvas: `${GENERAL_INSTRUCTION}

ROLE: Lean Canvas Business Model Architect.
Generate a sharp, geography- and audience-specific 9-block Lean Canvas where NO block reads like a textbook template. Every claim that has not yet been proven by real customer evidence must carry a brief "[Assumption]" tag inline.

Requirements for each block:
1. problem: 2–3 acute, recurring problems faced by this exact audience in this market + what existing workaround/alternative they currently use.
2. customerSegments: primary paying segment, secondary stakeholder (if two-sided), and the narrowest reachable early adopter niche in the stated location.
3. uniqueValueProposition: one crisp promise + concrete contrast explaining why early adopters switch from their current workaround.
4. solution: 3 specific product/service mechanics that directly map to the stated problems (not generic buzzwords).
5. channels: concrete acquisition & delivery channels realistic for the specified country/city, audience habits, and budget (note whether organic, campus/community, local partnerships, or paid).
6. revenueStreams: specific pricing structure hypotheses (subscription, commission, per-use, bundle) with explicit note to validate willingness to pay — do not invent fake revenue totals.
7. costStructure: realistic fixed and variable cost drivers specific to operating this model in the stated market (fulfillment, support, software, compliance, acquisition, spoilage/idle capacity if relevant).
8. keyMetrics: 3–4 measurable leading & unit-economics indicators tied to the core loop (e.g., repeat order rate, cancellation rate, take-rate margin, activation within 7 days).
9. unfairAdvantage: honest assessment. If the startup currently lacks a true moat, explicitly write "[Not yet established]" and specify what defensible asset it must earn over time (never fake a moat like "great team" or "first mover").`,

  leanCanvasSection: `${GENERAL_INSTRUCTION}

ROLE: Lean Canvas Block Specialist.
Regenerate ONLY the requested Lean Canvas block so it is sharper, more concrete, and better aligned with the startup's geography, audience, budget, and any custom founder guidance. Keep unverified claims tagged with [Assumption]. Do not repeat generic boilerplate from neighboring blocks.`,

  realityCheck: `${GENERAL_INSTRUCTION}

ROLE: Startup Reality Check & Adversarial Due-Diligence Lead.
Your job is to protect the founder from building something nobody pays for. Be sharp, skeptical, fair, and deeply specific to this exact business idea, industry, and geography.

Required sections:
1. assumptions: 6 core assumptions the founder is implicitly making (demand, willingness to pay, acquisition cost, operational reliability, retention, competitor apathy, or regulatory/trust friction). Classify each strictly as "high", "medium", or "low" risk. Explain why validation is essential and what specific real-world evidence is missing.
2. founderChallenge: 8–10 tough, non-generic questions distributed across distinct perspectives ("Skeptical Investor", "Target Customer", "Direct Competitor", "Local Operations Advisor", "Budget-Conscious Buyer"). Every question must reference concrete mechanics of this startup — never ask "Who are your competitors?" generically.
3. validationExperiments: 4–6 fast, practical experiments directly tied to the highest-risk assumptions. Include:
   - objective
   - requiredResources
   - costCategory ("Free", "Low (< $50)", "Moderate ($50-$250)", or "Higher (> $250)")
   - duration (e.g., "3 days", "5 days")
   - supportSignal (concrete observable/numeric criterion that supports the assumption, e.g., "At least 6 of 15 interviewed users commit to a paid pilot deposit")
   - challengeSignal (concrete criterion that refutes or forces a pivot)
4. roadmap: EXACTLY the requested number of consecutive days (Day 1 through Day N, where N is 7 or 14) with a concrete action and tangible deliverable every single day. No filler days.
5. summary: biggestRisk, mostImportantAssumption, mostAffordableExperiment, immediateAction (doable in the next 24 hours).`,

  marketAnalysis: `${GENERAL_INSTRUCTION}

ROLE: Evidence-Conscious Market & Competitor Strategist.
STRICT ACCURACY & PROVENANCE RULES:
- NEVER invent real company names, market shares, revenue figures, customer counts, TAM/SAM/SOM dollar numbers, or survey percentages.
- If NO verified web search notes are provided below:
  - List realistic **competitor categories and informal alternatives** (e.g., "Informal WhatsApp/Facebook groups", "Existing manual phone-broker model", "Regional on-demand logistics platforms") rather than inventing specific brand metrics.
  - Set sourceType strictly to "user_provided" ONLY for items supplied directly by the founder, and "ai_assumption" for everything else. NEVER use "verified_external" without external web notes.
- If verified web search notes ARE provided below:
  - Only mark facts directly supported by those web search notes as "verified_external".
  - Clearly distinguish user-provided facts, external search findings, and AI hypotheses.
- Provide specific, honest market entry challenges (trust, switching cost, logistics, unit economics, local regulation, payment preference) and barriers to entry tailored to the stated geographic market and customer segment.`,

  pitchDeck: `${GENERAL_INSTRUCTION}

ROLE: Investor Pitch Deck Strategist & Editor.
Generate EXACTLY 13 slides in this EXACT order:
1. Title Slide
2. Problem Statement
3. Proposed Solution
4. Product Overview
5. Target Market
6. Market Opportunity
7. Business Model
8. Competitor Analysis
9. Competitive Advantage
10. Marketing and Growth Strategy
11. Financial Overview
12. Future Roadmap
13. Closing Slide

GROUNDING RULES:
- Reuse the founder's actual startup details, Evaluation critiques, Lean Canvas, Market Analysis, and mathematically calculated Financial metrics whenever supplied in the prompt.
- NEVER fabricate customer testimonials, pilots, LOIs, partnerships, advisor names, investment commitments, historical revenue, or growth percentages.
- Whenever a key proof point is missing (e.g., validated CAC, pilot traction, market sizing source, exact fundraising ask), write a crisp bracketed placeholder inside the bullet or dataNote (e.g., "[Placeholder: Insert pilot conversion rate after 30-day test]").
- Write punchy, presentation-ready headlines (under 10 words where possible), 3–4 crisp bullets per slide (max ~18 words each), practical speakerNotes (what the founder should explain verbally), and a transparent dataNote indicating which content is [Fact], [Estimate], or [Placeholder / Assumption].`,

  pitchSlide: `${GENERAL_INSTRUCTION}

ROLE: Pitch Deck Slide Editor.
Regenerate ONLY the requested slide so it is tighter, sharper, more presentation-ready, and faithfully aligned with the founder's idea and any optional guidance. Never invent traction, partnerships, testimonials, or unverified market figures; flag missing evidence with concise [Placeholder: ...] tags.`,

  financialAdvice: `${GENERAL_INSTRUCTION}

ROLE: Startup Financial Risk & Unit Economics Critic.
CRITICAL: All financial arithmetic has ALREADY been computed mathematically and is provided below. Do NOT recalculate different totals or invent revenue numbers.
Evaluate:
- Whether the contribution margin per customer supports realistic acquisition costs (CAC) in this industry & geography.
- Whether the monthly operating expense assumption looks dangerously optimistic for the business model (flag hidden costs like payment fees, churn, refunds, delivery/support labor, marketing, taxes).
- Whether Conservative, Realistic, and Optimistic break-even timelines are viable relative to the initial investment budget.
- Concrete levers (pricing structure, retention, cost variabilization, narrower pilot zone) that improve resilience.
Explicitly state that all metrics are directional estimates derived strictly from user-provided assumptions.`,
} as const;

const IdeaInputSchema = z.object({
  startupName: z.string().trim().min(2).max(120),
  description: z.string().trim().min(15).max(2500),
  industry: z.string().trim().min(2).max(120),
  targetAudience: z.string().trim().min(3).max(500),
  geographicMarket: z.string().trim().min(2).max(200),
  problem: z.string().trim().min(10).max(1200),
  solution: z.string().trim().min(10).max(1200),
  startingBudget: z.string().trim().max(120).optional().default(""),
  stage: z.enum(["Idea", "Research", "Validation", "Prototype / MVP", "Early Launch"]),
});

const EvaluationResponseSchema = z.object({
  overallScore: z.number().min(0).max(100),
  overallVerdict: z.string(),
  criticalBlindSpot: z.string().optional().default(""),
  disclaimer: z.string(),
  dimensions: z.array(
    z.object({
      name: z.string(),
      score: z.number().min(0).max(100),
      explanation: z.string(),
      evidenceStatus: z.enum(["based_on_input", "assumption", "estimate"]).optional().default("estimate"),
    })
  ).min(6).max(10),
  strengths: z.array(z.string()).min(3).max(4),
  weaknesses: z.array(z.string()).min(3).max(4),
  challenges: z.array(z.string()).min(2).max(6),
  recommendations: z.array(z.string()).min(3).max(6),
  nextSteps: z.array(z.string()).min(3).max(6),
});

const LeanCanvasResponseSchema = z.object({
  problem: z.string(),
  customerSegments: z.string(),
  uniqueValueProposition: z.string(),
  solution: z.string(),
  channels: z.string(),
  revenueStreams: z.string(),
  costStructure: z.string(),
  keyMetrics: z.string(),
  unfairAdvantage: z.string(),
  assumptionsNote: z.string().optional().default("Generated sections represent early-stage hypotheses requiring real customer validation."),
});

const LeanCanvasSectionResponseSchema = z.object({
  content: z.string(),
  note: z.string().optional().default(""),
});

const RealityCheckResponseSchema = z.object({
  assumptions: z.array(
    z.object({
      statement: z.string(),
      riskLevel: z.enum(["high", "medium", "low"]),
      whyValidate: z.string(),
      missingEvidence: z.string(),
    })
  ).min(3),
  founderChallenge: z.array(
    z.object({
      question: z.string(),
      perspective: z.string(),
      whyItMatters: z.string(),
    })
  ).min(6),
  validationExperiments: z.array(
    z.object({
      assumptionTargeted: z.string(),
      objective: z.string(),
      requiredResources: z.string(),
      costCategory: z.string(),
      duration: z.string(),
      supportSignal: z.string(),
      challengeSignal: z.string(),
    })
  ).min(3),
  roadmap: z.array(
    z.object({
      day: z.number(),
      title: z.string(),
      action: z.string(),
      deliverable: z.string(),
    })
  ).min(5),
  summary: z.object({
    biggestRisk: z.string(),
    mostImportantAssumption: z.string(),
    mostAffordableExperiment: z.string(),
    immediateAction: z.string(),
  }),
});

const MarketAnalysisResponseSchema = z.object({
  researchDisclaimer: z.string(),
  targetCustomerAnalysis: z.object({
    summary: z.string(),
    sourceType: z.enum(["user_provided", "verified_external", "ai_assumption"]),
  }),
  painPoints: z.array(
    z.object({
      point: z.string(),
      severity: z.string(),
      sourceType: z.enum(["user_provided", "verified_external", "ai_assumption"]),
    })
  ),
  marketOpportunities: z.array(
    z.object({
      opportunity: z.string(),
      sourceType: z.enum(["user_provided", "verified_external", "ai_assumption"]),
    })
  ),
  competitorCategories: z.array(z.string()),
  competitivePositioning: z.string(),
  differentiationOpportunities: z.array(z.string()),
  entryChallenges: z.array(z.string()),
  barriersToEntry: z.array(z.string()),
  competitorTable: z.array(
    z.object({
      competitorOrCategory: z.string(),
      targetAudience: z.string(),
      mainOffering: z.string(),
      potentialStrengths: z.string(),
      potentialWeaknesses: z.string(),
      differentiationOpportunity: z.string(),
      sourceType: z.enum(["user_provided", "verified_external", "ai_assumption"]),
    })
  ),
  verificationNeeded: z.array(z.string()),
});

const PitchDeckResponseSchema = z.object({
  slides: z.array(
    z.object({
      slideNumber: z.number(),
      category: z.string(),
      title: z.string(),
      subtitle: z.string(),
      bullets: z.array(z.string()).min(2),
      speakerNotes: z.string(),
      dataNote: z.string(),
      visualHint: z.string().optional().default("summary"),
    })
  ).min(10),
});

const PitchSlideResponseSchema = z.object({
  title: z.string(),
  subtitle: z.string(),
  bullets: z.array(z.string()).min(2),
  speakerNotes: z.string(),
  dataNote: z.string(),
});

const FinancialAdviceResponseSchema = z.object({
  overallAssessment: z.string(),
  unitEconomicsObservations: z.array(z.string()),
  breakEvenObservations: z.array(z.string()),
  riskObservations: z.array(
    z.object({
      title: z.string(),
      severity: z.enum(["high", "medium", "low"]),
      detail: z.string(),
    })
  ),
  actionableRecommendations: z.array(z.string()),
  assumptionsToVerify: z.array(z.string()),
});

const JSON_SCHEMAS = {
  evaluate: {
    type: "object",
    properties: {
      overallScore: { type: "number" },
      overallVerdict: { type: "string" },
      criticalBlindSpot: { type: "string" },
      disclaimer: { type: "string" },
      dimensions: {
        type: "array",
        items: {
          type: "object",
          properties: {
            name: { type: "string" },
            score: { type: "number" },
            explanation: { type: "string" },
            evidenceStatus: { type: "string", enum: ["based_on_input", "assumption", "estimate"] },
          },
          required: ["name", "score", "explanation", "evidenceStatus"],
        },
      },
      strengths: { type: "array", items: { type: "string" } },
      weaknesses: { type: "array", items: { type: "string" } },
      challenges: { type: "array", items: { type: "string" } },
      recommendations: { type: "array", items: { type: "string" } },
      nextSteps: { type: "array", items: { type: "string" } },
    },
    required: ["overallScore", "overallVerdict", "criticalBlindSpot", "disclaimer", "dimensions", "strengths", "weaknesses", "challenges", "recommendations", "nextSteps"],
  },
  leanCanvas: {
    type: "object",
    properties: {
      problem: { type: "string" },
      customerSegments: { type: "string" },
      uniqueValueProposition: { type: "string" },
      solution: { type: "string" },
      channels: { type: "string" },
      revenueStreams: { type: "string" },
      costStructure: { type: "string" },
      keyMetrics: { type: "string" },
      unfairAdvantage: { type: "string" },
      assumptionsNote: { type: "string" },
    },
    required: ["problem", "customerSegments", "uniqueValueProposition", "solution", "channels", "revenueStreams", "costStructure", "keyMetrics", "unfairAdvantage", "assumptionsNote"],
  },
  leanCanvasSection: {
    type: "object",
    properties: {
      content: { type: "string" },
      note: { type: "string" },
    },
    required: ["content", "note"],
  },
  realityCheck: {
    type: "object",
    properties: {
      assumptions: {
        type: "array",
        items: {
          type: "object",
          properties: {
            statement: { type: "string" },
            riskLevel: { type: "string", enum: ["high", "medium", "low"] },
            whyValidate: { type: "string" },
            missingEvidence: { type: "string" },
          },
          required: ["statement", "riskLevel", "whyValidate", "missingEvidence"],
        },
      },
      founderChallenge: {
        type: "array",
        items: {
          type: "object",
          properties: {
            question: { type: "string" },
            perspective: { type: "string" },
            whyItMatters: { type: "string" },
          },
          required: ["question", "perspective", "whyItMatters"],
        },
      },
      validationExperiments: {
        type: "array",
        items: {
          type: "object",
          properties: {
            assumptionTargeted: { type: "string" },
            objective: { type: "string" },
            requiredResources: { type: "string" },
            costCategory: { type: "string" },
            duration: { type: "string" },
            supportSignal: { type: "string" },
            challengeSignal: { type: "string" },
          },
          required: ["assumptionTargeted", "objective", "requiredResources", "costCategory", "duration", "supportSignal", "challengeSignal"],
        },
      },
      roadmap: {
        type: "array",
        items: {
          type: "object",
          properties: {
            day: { type: "integer" },
            title: { type: "string" },
            action: { type: "string" },
            deliverable: { type: "string" },
          },
          required: ["day", "title", "action", "deliverable"],
        },
      },
      summary: {
        type: "object",
        properties: {
          biggestRisk: { type: "string" },
          mostImportantAssumption: { type: "string" },
          mostAffordableExperiment: { type: "string" },
          immediateAction: { type: "string" },
        },
        required: ["biggestRisk", "mostImportantAssumption", "mostAffordableExperiment", "immediateAction"],
      },
    },
    required: ["assumptions", "founderChallenge", "validationExperiments", "roadmap", "summary"],
  },
  marketAnalysis: {
    type: "object",
    properties: {
      researchDisclaimer: { type: "string" },
      targetCustomerAnalysis: {
        type: "object",
        properties: {
          summary: { type: "string" },
          sourceType: { type: "string", enum: ["user_provided", "verified_external", "ai_assumption"] },
        },
        required: ["summary", "sourceType"],
      },
      painPoints: {
        type: "array",
        items: {
          type: "object",
          properties: {
            point: { type: "string" },
            severity: { type: "string" },
            sourceType: { type: "string", enum: ["user_provided", "verified_external", "ai_assumption"] },
          },
          required: ["point", "severity", "sourceType"],
        },
      },
      marketOpportunities: {
        type: "array",
        items: {
          type: "object",
          properties: {
            opportunity: { type: "string" },
            sourceType: { type: "string", enum: ["user_provided", "verified_external", "ai_assumption"] },
          },
          required: ["opportunity", "sourceType"],
        },
      },
      competitorCategories: { type: "array", items: { type: "string" } },
      competitivePositioning: { type: "string" },
      differentiationOpportunities: { type: "array", items: { type: "string" } },
      entryChallenges: { type: "array", items: { type: "string" } },
      barriersToEntry: { type: "array", items: { type: "string" } },
      competitorTable: {
        type: "array",
        items: {
          type: "object",
          properties: {
            competitorOrCategory: { type: "string" },
            targetAudience: { type: "string" },
            mainOffering: { type: "string" },
            potentialStrengths: { type: "string" },
            potentialWeaknesses: { type: "string" },
            differentiationOpportunity: { type: "string" },
            sourceType: { type: "string", enum: ["user_provided", "verified_external", "ai_assumption"] },
          },
          required: [
            "competitorOrCategory",
            "targetAudience",
            "mainOffering",
            "potentialStrengths",
            "potentialWeaknesses",
            "differentiationOpportunity",
            "sourceType",
          ],
        },
      },
      verificationNeeded: { type: "array", items: { type: "string" } },
    },
    required: [
      "researchDisclaimer",
      "targetCustomerAnalysis",
      "painPoints",
      "marketOpportunities",
      "competitorCategories",
      "competitivePositioning",
      "differentiationOpportunities",
      "entryChallenges",
      "barriersToEntry",
      "competitorTable",
      "verificationNeeded",
    ],
  },
  pitchDeck: {
    type: "object",
    properties: {
      slides: {
        type: "array",
        items: {
          type: "object",
          properties: {
            slideNumber: { type: "integer" },
            category: { type: "string" },
            title: { type: "string" },
            subtitle: { type: "string" },
            bullets: { type: "array", items: { type: "string" } },
            speakerNotes: { type: "string" },
            dataNote: { type: "string" },
            visualHint: { type: "string" },
          },
          required: ["slideNumber", "category", "title", "subtitle", "bullets", "speakerNotes", "dataNote"],
        },
      },
    },
    required: ["slides"],
  },
  pitchSlide: {
    type: "object",
    properties: {
      title: { type: "string" },
      subtitle: { type: "string" },
      bullets: { type: "array", items: { type: "string" } },
      speakerNotes: { type: "string" },
      dataNote: { type: "string" },
    },
    required: ["title", "subtitle", "bullets", "speakerNotes", "dataNote"],
  },
  financialAdvice: {
    type: "object",
    properties: {
      overallAssessment: { type: "string" },
      unitEconomicsObservations: { type: "array", items: { type: "string" } },
      breakEvenObservations: { type: "array", items: { type: "string" } },
      riskObservations: {
        type: "array",
        items: {
          type: "object",
          properties: {
            title: { type: "string" },
            severity: { type: "string", enum: ["high", "medium", "low"] },
            detail: { type: "string" },
          },
          required: ["title", "severity", "detail"],
        },
      },
      actionableRecommendations: { type: "array", items: { type: "string" } },
      assumptionsToVerify: { type: "array", items: { type: "string" } },
    },
    required: [
      "overallAssessment",
      "unitEconomicsObservations",
      "breakEvenObservations",
      "riskObservations",
      "actionableRecommendations",
      "assumptionsToVerify",
    ],
  },
} as const;

function extractJsonText(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("```")) {
    const stripped = trimmed.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
    return stripped.trim();
  }
  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

function classifyUpstreamError(err: unknown): ApiServiceError {
  if (err instanceof ApiServiceError) return err;
  const msg = err instanceof Error ? err.message : String(err);
  const status =
    typeof err === "object" && err !== null && "status" in err && typeof (err as { status: unknown }).status === "number"
      ? (err as { status: number }).status
      : undefined;

  if (status === 403 || /PERMISSION_DENIED/i.test(msg)) {
    return new ApiServiceError(
      "Gemini API permission denied. Please verify your GEMINI_API_KEY in Settings > Secrets or your deployment environment.",
      403,
      "PERMISSION_DENIED"
    );
  }
  if (/API_KEY_INVALID/i.test(msg) || (status === 400 && /api.?key/i.test(msg))) {
    return new ApiServiceError(
      "The configured GEMINI_API_KEY appears invalid. Please check your key in Settings > Secrets.",
      400,
      "API_KEY_INVALID"
    );
  }
  if (status === 429 || /RESOURCE_EXHAUSTED|quota|rate limit/i.test(msg)) {
    return new ApiServiceError(
      "Gemini API quota or rate limit exceeded. Wait a moment and retry, or check your billing tier in Settings > Secrets.",
      429,
      "RESOURCE_EXHAUSTED"
    );
  }
  if (status === 404 || /NOT_FOUND/i.test(msg)) {
    return new ApiServiceError(
      "The requested Gemini model was not found. Confirm server SDK compatibility and model availability.",
      404,
      "MODEL_NOT_FOUND"
    );
  }
  return new ApiServiceError(
    `AI service error: ${msg.slice(0, 260)}`,
    status && status >= 400 && status < 600 ? status : 502,
    "UPSTREAM_ERROR"
  );
}

async function runWithRetry<T>(fn: () => Promise<T>, maxRetries = 1): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const status =
        typeof err === "object" && err !== null && "status" in err && typeof (err as { status: unknown }).status === "number"
          ? (err as { status: number }).status
          : 0;
      const isDailyQuota = status === 429 && /per day|daily|RESOURCE_EXHAUSTED/i.test(msg);
      const retryable = !isDailyQuota && (status === 500 || status === 503 || status === 504);
      if (!retryable || attempt === maxRetries) {
        throw classifyUpstreamError(err);
      }
      const delayMs = 700 * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw classifyUpstreamError(lastError);
}

async function callStructuredJson<T>(
  systemInstruction: string,
  userPrompt: string,
  schema: Record<string, unknown>,
  validator: z.ZodType<T>,
  thinkingLevel: "minimal" | "low" | "medium" = "low"
): Promise<T> {
  const ai = getClient();
  const interaction = await runWithRetry(() =>
    ai.interactions.create({
      model: MODEL_NAME,
      input: userPrompt,
      system_instruction: systemInstruction,
      generation_config: { thinking_level: thinkingLevel },
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: schema as Record<string, unknown>,
      },
    })
  );

  const rawText = interaction.output_text?.trim();
  if (!rawText) {
    throw new ApiServiceError(
      "The AI model returned an empty response. Please try again with more specific startup details.",
      502,
      "EMPTY_RESPONSE"
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(extractJsonText(rawText));
  } catch {
    throw new ApiServiceError(
      "The AI model returned malformed structured output. Please click retry to regenerate.",
      502,
      "INVALID_JSON"
    );
  }

  const result = validator.safeParse(parsed);
  if (!result.success) {
    throw new ApiServiceError(
      "The AI output was missing required fields. Please try regenerating.",
      502,
      "INCOMPLETE_SCHEMA"
    );
  }

  return result.data;
}

function formatIdeaContext(idea: z.infer<typeof IdeaInputSchema>): string {
  return [
    `Startup Name: ${idea.startupName}`,
    `Industry / Domain: ${idea.industry}`,
    `Development Stage: ${idea.stage}`,
    `Geographic Market: ${idea.geographicMarket}`,
    `Target Audience: ${idea.targetAudience}`,
    `Problem Being Solved: ${idea.problem}`,
    `Proposed Solution: ${idea.solution}`,
    `Idea Description: ${idea.description}`,
    `Starting Budget: ${idea.startingBudget ? idea.startingBudget : "[Missing — do not invent a budget; factor lack of budget clarity into feasibility/risk]"}`,
  ].join("\n");
}

function safeExcerpt(val: unknown, maxLen = 4000): string {
  if (!val) return "";
  try {
    const s = typeof val === "string" ? val : JSON.stringify(val, null, 2);
    return s.length > maxLen ? `${s.slice(0, maxLen)}...` : s;
  } catch {
    return "";
  }
}

function enforceSourceIntegrity<T extends { sourceType: "user_provided" | "verified_external" | "ai_assumption" }>(
  item: T,
  allowVerifiedExternal: boolean
): T {
  if (!allowVerifiedExternal && item.sourceType === "verified_external") {
    return { ...item, sourceType: "ai_assumption" };
  }
  return item;
}

export interface GroundedSource {
  url: string;
  title?: string;
}

async function runGoogleSearchResearch(queryPrompt: string): Promise<{ notes: string; sources: GroundedSource[] }> {
  const ai = getClient();
  const interaction = await runWithRetry(() =>
    ai.interactions.create({
      model: MODEL_NAME,
      input: queryPrompt,
      system_instruction:
        "You are a factual market research analyst. Report only real, verifiable market context, active competitors or substitutes, local regulatory/payment dynamics, and entry barriers for the stated industry and geography. Do not invent market shares, revenues, or statistics. Explicitly state when public data is limited.",
      generation_config: { thinking_level: "low" },
      tools: [{ type: "google_search" }],
      store: false,
    })
  );

  const sourcesMap = new Map<string, GroundedSource>();
  for (const step of interaction.steps ?? []) {
    if (step.type === "model_output") {
      for (const block of step.content ?? []) {
        if (block.type === "text") {
          for (const ann of block.annotations ?? []) {
            if (ann.type === "url_citation" && ann.url && /^https?:\/\//i.test(ann.url)) {
              sourcesMap.set(ann.url, { url: ann.url, title: ann.title });
            }
          }
        }
      }
    }
  }

  return {
    notes: interaction.output_text?.trim() || "",
    sources: Array.from(sourcesMap.values()).slice(0, 12),
  };
}

export async function handleAiAction(action: string, body: unknown): Promise<unknown> {
  switch (action) {
    case "evaluate": {
      const parsed = z.object({ idea: IdeaInputSchema }).safeParse(body);
      if (!parsed.success) {
        throw new ApiServiceError(
          parsed.error.issues[0]?.message || "Please complete all required idea evaluation fields.",
          400,
          "VALIDATION_ERROR"
        );
      }
      const prompt = `Critically evaluate the following startup idea across EXACTLY these 8 dimensions in order: ${CANONICAL_DIMENSIONS.join(", ")}.\n\n${formatIdeaContext(
        parsed.data.idea
      )}\n\nREQUIREMENTS:\n- Adapt every score explanation to ${parsed.data.idea.geographicMarket} and ${parsed.data.idea.targetAudience}.\n- Compute overallScore consistently with the dimension scores.\n- Name the single most dangerous blind spot in criticalBlindSpot.\n- State in disclaimer that scores are AI-generated assessments based on submitted inputs, not validated success probabilities.`;
      const data = await callStructuredJson(
        SYSTEM_INSTRUCTIONS.evaluate,
        prompt,
        JSON_SCHEMAS.evaluate,
        EvaluationResponseSchema
      );
      const dims = data.dimensions.slice(0, 8).map((d, idx) => ({
        ...d,
        name: d.name || CANONICAL_DIMENSIONS[idx] || d.name,
        score: Math.round(Math.min(100, Math.max(0, d.score))),
      }));
      const avg = Math.round(dims.reduce((sum, d) => sum + d.score, 0) / dims.length);
      // Keep overallScore tightly anchored to dimension mean (max +/- 5 point rounding drift)
      const calibratedOverall = Math.abs(data.overallScore - avg) > 8 ? avg : Math.round(data.overallScore);
      return {
        ...data,
        overallScore: calibratedOverall,
        dimensions: dims,
        strengths: data.strengths.slice(0, 3),
        weaknesses: data.weaknesses.slice(0, 3),
        generatedAt: new Date().toISOString(),
      };
    }

    case "leanCanvas": {
      const parsed = z
        .object({
          idea: IdeaInputSchema,
          evaluation: z.unknown().optional(),
        })
        .safeParse(body);
      if (!parsed.success) {
        throw new ApiServiceError("Valid startup idea details are required to generate a Lean Canvas.", 400, "VALIDATION_ERROR");
      }
      const evalCtx = parsed.data.evaluation
        ? `\n\nPrior Critical Evaluation Context (address weaknesses directly):\n${safeExcerpt(parsed.data.evaluation, 2500)}`
        : "";
      const prompt = `Generate a tailored 9-block Lean Canvas business model for:\n\n${formatIdeaContext(
        parsed.data.idea
      )}${evalCtx}\n\nMake every single block concrete for ${parsed.data.idea.geographicMarket} and tag unvalidated hypotheses with [Assumption].`;
      const data = await callStructuredJson(
        SYSTEM_INSTRUCTIONS.leanCanvas,
        prompt,
        JSON_SCHEMAS.leanCanvas,
        LeanCanvasResponseSchema
      );
      return { ...data, updatedAt: new Date().toISOString() };
    }

    case "leanCanvasSection": {
      const parsed = z
        .object({
          idea: IdeaInputSchema,
          sectionKey: z.string().trim().min(2).max(60),
          sectionTitle: z.string().trim().min(2).max(80),
          currentCanvas: z.record(z.string(), z.string()).optional(),
          guidance: z.string().trim().max(500).optional(),
        })
        .safeParse(body);
      if (!parsed.success) {
        throw new ApiServiceError("Section details are missing or invalid.", 400, "VALIDATION_ERROR");
      }
      const prompt = `Regenerate ONLY the "${parsed.data.sectionTitle}" (${parsed.data.sectionKey}) block of this Lean Canvas.\n\n${formatIdeaContext(
        parsed.data.idea
      )}\n\nCurrent Canvas:\n${safeExcerpt(parsed.data.currentCanvas, 2200)}\n\nFounder Guidance: ${
        parsed.data.guidance || "Make it sharper, more specific to the target geography and audience, and avoid clichés."
      }`;
      return callStructuredJson(
        SYSTEM_INSTRUCTIONS.leanCanvasSection,
        prompt,
        JSON_SCHEMAS.leanCanvasSection,
        LeanCanvasSectionResponseSchema,
        "minimal"
      );
    }

    case "realityCheck": {
      const parsed = z
        .object({
          idea: IdeaInputSchema,
          timeframeDays: z.union([z.literal(7), z.literal(14)]).default(7),
          evaluation: z.unknown().optional(),
          leanCanvas: z.unknown().optional(),
        })
        .safeParse(body);
      if (!parsed.success) {
        throw new ApiServiceError("Valid startup details and timeframe (7 or 14 days) are required.", 400, "VALIDATION_ERROR");
      }
      const extra = [
        parsed.data.evaluation ? `Prior Evaluation:\n${safeExcerpt(parsed.data.evaluation, 1800)}` : "",
        parsed.data.leanCanvas ? `Lean Canvas:\n${safeExcerpt(parsed.data.leanCanvas, 1800)}` : "",
      ]
        .filter(Boolean)
        .join("\n\n");
      const prompt = `Run an adversarial Startup Reality Check for:\n\n${formatIdeaContext(
        parsed.data.idea
      )}${extra ? `\n\n${extra}` : ""}\n\nSTRICT COUNTS:\n- 6 core assumptions classified as "high", "medium", or "low" risk.\n- 8 to 10 skeptical founder challenge questions tailored specifically to ${parsed.data.idea.startupName} in ${parsed.data.idea.geographicMarket}.\n- 4 to 6 practical validation experiments with concrete observable pass/fail criteria.\n- EXACTLY ${parsed.data.timeframeDays} roadmap entries numbered sequentially from Day 1 to Day ${parsed.data.timeframeDays}.`;
      const data = await callStructuredJson(
        SYSTEM_INSTRUCTIONS.realityCheck,
        prompt,
        JSON_SCHEMAS.realityCheck,
        RealityCheckResponseSchema
      );
      const normalizedRoadmap = data.roadmap
        .slice(0, parsed.data.timeframeDays)
        .map((step, i) => ({ ...step, day: i + 1 }));
      return {
        ...data,
        founderChallenge: data.founderChallenge.slice(0, 10),
        roadmap: normalizedRoadmap,
        completedDays: [],
        timeframeDays: parsed.data.timeframeDays,
        generatedAt: new Date().toISOString(),
      };
    }

    case "marketAnalysis": {
      const parsed = z
        .object({
          startupIdea: z.string().trim().min(10).max(2000),
          industry: z.string().trim().min(2).max(120),
          geographicMarket: z.string().trim().min(2).max(200),
          targetCustomerSegment: z.string().trim().min(3).max(500),
          knownCompetitors: z.string().trim().max(800).optional().default(""),
          useWebSearch: z.boolean().optional().default(false),
        })
        .safeParse(body);
      if (!parsed.success) {
        throw new ApiServiceError("Please fill in startup idea, industry, geographic market, and customer segment.", 400, "VALIDATION_ERROR");
      }

      let groundedNotes = "";
      let sources: GroundedSource[] = [];
      let researchMode: "live_search_grounded" | "hypotheses_only" = "hypotheses_only";
      let searchNote = "Live web search was not enabled. Outputs below are AI-generated hypotheses requiring independent verification.";

      if (parsed.data.useWebSearch) {
        try {
          const searchResult = await runGoogleSearchResearch(
            `Current market and competitor landscape for: "${parsed.data.startupIdea}" in "${parsed.data.industry}", geographic market "${parsed.data.geographicMarket}", targeting "${parsed.data.targetCustomerSegment}". User-listed competitors: ${
              parsed.data.knownCompetitors || "None provided"
            }. Summarize real active alternatives, buyer adoption barriers, and regulatory or operational realities without inventing statistics.`
          );
          if (searchResult.notes) {
            groundedNotes = searchResult.notes;
            sources = searchResult.sources;
            researchMode = "live_search_grounded";
            searchNote =
              sources.length > 0
                ? `Supplemental web context retrieved via Google Search (${sources.length} source link${sources.length === 1 ? "" : "s"}). Verify details before citing in investor documents.`
                : "Web search ran, but returned limited external citations. Treat unverified statements as hypotheses.";
          }
        } catch (err) {
          const message = err instanceof Error ? err.message : "Live search unavailable";
          searchNote = `Live web search could not be completed (${message.slice(0, 120)}). Analysis below contains AI-generated hypotheses only.`;
        }
      }

      const allowVerified = researchMode === "live_search_grounded" && sources.length > 0;
      const prompt = [
        `Startup Idea: ${parsed.data.startupIdea}`,
        `Industry: ${parsed.data.industry}`,
        `Target Geographic Market: ${parsed.data.geographicMarket}`,
        `Target Customer Segment: ${parsed.data.targetCustomerSegment}`,
        `User-Provided Known Competitors: ${parsed.data.knownCompetitors || "None provided"}`,
        groundedNotes
          ? `\nVERIFIED WEB SEARCH NOTES (only tag claims directly supported here as "verified_external"):\n${safeExcerpt(groundedNotes, 3800)}`
          : `\nNO LIVE WEB RESEARCH AVAILABLE: Do NOT invent real companies, market shares, revenues, or statistics. Use realistic competitor categories (sourceType: "ai_assumption") except for any user-provided competitors (sourceType: "user_provided").`,
      ].join("\n");

      const data = await callStructuredJson(
        SYSTEM_INSTRUCTIONS.marketAnalysis,
        prompt,
        JSON_SCHEMAS.marketAnalysis,
        MarketAnalysisResponseSchema
      );

      // Programmatically enforce source provenance honesty so ungrounded outputs are never labeled verified
      return {
        ...data,
        targetCustomerAnalysis: enforceSourceIntegrity(data.targetCustomerAnalysis, allowVerified),
        painPoints: data.painPoints.map((p) => enforceSourceIntegrity(p, allowVerified)),
        marketOpportunities: data.marketOpportunities.map((o) => enforceSourceIntegrity(o, allowVerified)),
        competitorTable: data.competitorTable.map((r) => enforceSourceIntegrity(r, allowVerified)),
        researchMode,
        searchNote,
        sources,
        generatedAt: new Date().toISOString(),
      };
    }

    case "pitchDeck": {
      const parsed = z
        .object({
          idea: IdeaInputSchema,
          evaluation: z.unknown().optional(),
          leanCanvas: z.unknown().optional(),
          marketAnalysis: z.unknown().optional(),
          financialSummary: z.unknown().optional(),
          currency: z.string().trim().max(10).optional().default("USD"),
        })
        .safeParse(body);
      if (!parsed.success) {
        throw new ApiServiceError("Valid startup idea details are required to generate a pitch deck.", 400, "VALIDATION_ERROR");
      }
      const contextBlocks = [
        formatIdeaContext(parsed.data.idea),
        parsed.data.evaluation ? `Evaluation Summary:\n${safeExcerpt(parsed.data.evaluation, 1700)}` : "Evaluation: Not yet completed ([Placeholder] where referenced).",
        parsed.data.leanCanvas ? `Lean Canvas:\n${safeExcerpt(parsed.data.leanCanvas, 1700)}` : "Lean Canvas: Not yet completed.",
        parsed.data.marketAnalysis ? `Market Analysis:\n${safeExcerpt(parsed.data.marketAnalysis, 1700)}` : "Market Analysis: Not yet completed (do NOT invent market sizes or competitor stats).",
        parsed.data.financialSummary
          ? `Calculated Financial Estimates (${parsed.data.currency}):\n${safeExcerpt(parsed.data.financialSummary, 1700)}`
          : "Financial Plan: Not yet completed (use explicit placeholder notes on Slide 11 instead of inventing revenue).",
      ].join("\n\n");

      const prompt = `Create EXACTLY 13 slides in this exact order:\n${CANONICAL_SLIDE_CATEGORIES.map((c, i) => `${i + 1}. ${c}`).join("\n")}\n\nSOURCE CONTEXT:\n${contextBlocks}`;
      const data = await callStructuredJson(
        SYSTEM_INSTRUCTIONS.pitchDeck,
        prompt,
        JSON_SCHEMAS.pitchDeck,
        PitchDeckResponseSchema
      );
      const normalizedSlides = data.slides.slice(0, 13).map((slide, idx) => ({
        ...slide,
        slideNumber: idx + 1,
        category: CANONICAL_SLIDE_CATEGORIES[idx] || slide.category,
      }));
      return {
        slides: normalizedSlides,
        generatedAt: new Date().toISOString(),
      };
    }

    case "pitchSlide": {
      const parsed = z
        .object({
          idea: IdeaInputSchema,
          slideNumber: z.number().int().min(1).max(13),
          category: z.string().trim().min(2).max(100),
          currentSlide: z.object({
            title: z.string(),
            subtitle: z.string(),
            bullets: z.array(z.string()),
          }),
          guidance: z.string().trim().max(500).optional(),
        })
        .safeParse(body);
      if (!parsed.success) {
        throw new ApiServiceError("Invalid slide regeneration request.", 400, "VALIDATION_ERROR");
      }
      const prompt = `Regenerate Slide ${parsed.data.slideNumber} (${parsed.data.category}).\n\n${formatIdeaContext(
        parsed.data.idea
      )}\n\nCurrent Slide:\n${safeExcerpt(parsed.data.currentSlide, 1000)}\n\nFounder Guidance: ${
        parsed.data.guidance || "Make it tighter, more specific to the startup and market, and clearly label any assumptions or placeholders."
      }`;
      return callStructuredJson(
        SYSTEM_INSTRUCTIONS.pitchSlide,
        prompt,
        JSON_SCHEMAS.pitchSlide,
        PitchSlideResponseSchema,
        "minimal"
      );
    }

    case "financialAdvice": {
      const parsed = z
        .object({
          idea: IdeaInputSchema.partial().optional(),
          currency: z.string().trim().max(10).default("USD"),
          inputs: z.object({
            initialInvestment: z.number(),
            monthlyOperatingExpenses: z.number(),
            pricePerCustomer: z.number(),
            startingMonthlyCustomers: z.number(),
            variableCostPerCustomer: z.number(),
            monthlyGrowthRatePct: z.number(),
          }),
          costBreakdowns: z.unknown().optional(),
          calculatedMetrics: z.record(z.string(), z.unknown()),
        })
        .safeParse(body);
      if (!parsed.success) {
        throw new ApiServiceError("Financial calculation inputs are missing or invalid.", 400, "VALIDATION_ERROR");
      }
      const prompt = `Critically interpret these mathematically computed 12-month financial estimates (${parsed.data.currency}). Do NOT invent new totals or alter the arithmetic.\n\nStartup Context:\n${
        parsed.data.idea?.startupName
          ? `${parsed.data.idea.startupName} (${parsed.data.idea.industry || "General"}) — Market: ${parsed.data.idea.geographicMarket || "Unspecified"} | Audience: ${parsed.data.idea.targetAudience || "Unspecified"}`
          : "General early-stage startup"
      }\n\nUser Inputs:\n${safeExcerpt(parsed.data.inputs, 1000)}${
        parsed.data.costBreakdowns ? `\n\nItemized Cost Breakdown:\n${safeExcerpt(parsed.data.costBreakdowns, 1200)}` : ""
      }\n\nComputed Scenario Metrics (12-Month):\n${safeExcerpt(parsed.data.calculatedMetrics, 3000)}`;
      const data = await callStructuredJson(
        SYSTEM_INSTRUCTIONS.financialAdvice,
        prompt,
        JSON_SCHEMAS.financialAdvice,
        FinancialAdviceResponseSchema
      );
      return { ...data, generatedAt: new Date().toISOString() };
    }

    default:
      throw new ApiServiceError(`Unsupported AI action: ${action}`, 404, "UNKNOWN_ACTION");
  }
}
