export type SectionId =
  | "dashboard"
  | "evaluator"
  | "business-model"
  | "reality-check"
  | "market-analysis"
  | "pitch-deck"
  | "financial-planner"
  | "saved-projects"
  | "settings";

export type StartupStage = "Idea" | "Research" | "Validation" | "Prototype / MVP" | "Early Launch";

export interface StartupIdeaInput {
  startupName: string;
  description: string;
  industry: string;
  targetAudience: string;
  geographicMarket: string;
  problem: string;
  solution: string;
  startingBudget: string;
  stage: StartupStage;
}

export interface EvaluationDimension {
  name: string;
  score: number;
  explanation: string;
  evidenceStatus?: "based_on_input" | "assumption" | "estimate";
}

export interface EvaluationResult {
  overallScore: number;
  overallVerdict: string;
  criticalBlindSpot?: string;
  disclaimer: string;
  dimensions: EvaluationDimension[];
  strengths: string[];
  weaknesses: string[];
  challenges: string[];
  recommendations: string[];
  nextSteps: string[];
  generatedAt: string;
}

export type LeanCanvasKey =
  | "problem"
  | "customerSegments"
  | "uniqueValueProposition"
  | "solution"
  | "channels"
  | "revenueStreams"
  | "costStructure"
  | "keyMetrics"
  | "unfairAdvantage";

export interface LeanCanvasData {
  problem: string;
  customerSegments: string;
  uniqueValueProposition: string;
  solution: string;
  channels: string;
  revenueStreams: string;
  costStructure: string;
  keyMetrics: string;
  unfairAdvantage: string;
  assumptionsNote: string;
  updatedAt: string;
}

export interface RealityAssumption {
  statement: string;
  riskLevel: "high" | "medium" | "low";
  whyValidate: string;
  missingEvidence: string;
}

export interface FounderQuestion {
  question: string;
  perspective: string;
  whyItMatters: string;
}

export interface ValidationExperiment {
  assumptionTargeted: string;
  objective: string;
  requiredResources: string;
  costCategory: string;
  duration: string;
  supportSignal: string;
  challengeSignal: string;
}

export interface RoadmapDay {
  day: number;
  title: string;
  action: string;
  deliverable: string;
}

export interface RealityCheckResult {
  timeframeDays: 7 | 14;
  assumptions: RealityAssumption[];
  founderChallenge: FounderQuestion[];
  validationExperiments: ValidationExperiment[];
  roadmap: RoadmapDay[];
  completedDays?: number[];
  summary: {
    biggestRisk: string;
    mostImportantAssumption: string;
    mostAffordableExperiment: string;
    immediateAction: string;
  };
  generatedAt: string;
}

export type SourceType = "user_provided" | "verified_external" | "ai_assumption";

export interface GroundedSource {
  url: string;
  title?: string;
}

export interface MarketCompetitorRow {
  competitorOrCategory: string;
  targetAudience: string;
  mainOffering: string;
  potentialStrengths: string;
  potentialWeaknesses: string;
  differentiationOpportunity: string;
  sourceType: SourceType;
}

export interface MarketAnalysisInput {
  startupIdea: string;
  industry: string;
  geographicMarket: string;
  targetCustomerSegment: string;
  knownCompetitors: string;
  useWebSearch: boolean;
}

export interface MarketAnalysisResult {
  researchMode: "live_search_grounded" | "hypotheses_only";
  searchNote: string;
  researchDisclaimer: string;
  sources: GroundedSource[];
  targetCustomerAnalysis: {
    summary: string;
    sourceType: SourceType;
  };
  painPoints: Array<{
    point: string;
    severity: string;
    sourceType: SourceType;
  }>;
  marketOpportunities: Array<{
    opportunity: string;
    sourceType: SourceType;
  }>;
  competitorCategories: string[];
  competitivePositioning: string;
  differentiationOpportunities: string[];
  entryChallenges: string[];
  barriersToEntry: string[];
  competitorTable: MarketCompetitorRow[];
  verificationNeeded: string[];
  generatedAt: string;
}

export interface PitchSlide {
  slideNumber: number;
  category: string;
  title: string;
  subtitle: string;
  bullets: string[];
  speakerNotes: string;
  dataNote: string;
  visualHint?: string;
}

export interface PitchDeckResult {
  slides: PitchSlide[];
  generatedAt: string;
}

export interface FinancialInputs {
  initialInvestment: number;
  monthlyOperatingExpenses: number;
  pricePerCustomer: number;
  startingMonthlyCustomers: number;
  variableCostPerCustomer: number;
  monthlyGrowthRatePct: number;
}

export interface FinancialAdviceResult {
  overallAssessment: string;
  unitEconomicsObservations: string[];
  breakEvenObservations: string[];
  riskObservations: Array<{
    title: string;
    severity: "high" | "medium" | "low";
    detail: string;
  }>;
  actionableRecommendations: string[];
  assumptionsToVerify: string[];
  generatedAt: string;
}

export interface CostItem {
  id: string;
  label: string;
  amount: number;
}

export interface FinancialPlanData {
  inputs: FinancialInputs;
  currency?: "USD" | "EUR" | "GBP" | "PKR" | "INR" | "CAD";
  startupCostItems?: CostItem[];
  monthlyExpenseItems?: CostItem[];
  advice?: FinancialAdviceResult;
  updatedAt: string;
}

export interface ActivityEntry {
  id: string;
  projectId: string;
  projectName: string;
  action: string;
  timestamp: string;
}

export interface StartupProject {
  id: string;
  name: string;
  idea: StartupIdeaInput;
  evaluation?: EvaluationResult;
  leanCanvas?: LeanCanvasData;
  realityCheck?: RealityCheckResult;
  marketInput?: MarketAnalysisInput;
  marketAnalysis?: MarketAnalysisResult;
  financialPlan?: FinancialPlanData;
  pitchDeck?: PitchDeckResult;
  createdAt: string;
  updatedAt: string;
}

export interface AppSettings {
  defaultCurrency: "USD" | "EUR" | "GBP" | "PKR" | "INR" | "CAD";
  defaultGeographicMarket: string;
  defaultRoadmapDays: 7 | 14;
  founderName: string;
}

export type ToastKind = "success" | "error" | "info";

export interface ToastMessage {
  id: string;
  kind: ToastKind;
  text: string;
}
