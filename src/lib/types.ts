export type UserRole = "manager" | "employee";

export interface Employee {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  department: string;
  title: string;
  created_at: string;
}

export interface Review {
  id: string;
  employee_id: string;
  reviewer_id: string;
  review_month: string; // YYYY-MM
  output_quality: number; // 1-5
  attendance: number; // 1-5
  teamwork: number; // 1-5
  overall_score: number;
  comment: string;
  created_at: string;
  updated_at: string;
}

export interface AICoachResult {
  alignmentStatus: "aligned" | "minor_gap" | "misaligned";
  alignmentNote: string;
  actionabilityScore: number; // 1-5
  suggestedRewrite: string;
  nextMonthFocus: string[];
  provider: string;
}

export interface AIDigestResult {
  headline: string;
  topStrength: string;
  watchOutArea: string;
  nextMonthGoals: string[];
  trendSummary: string;
  provider: string;
}

export interface GrowthEvidenceItem {
  reviewMonth: string;
  observation: string;
}

export interface GrowthAnalysis {
  evidenceSufficiency: "strong" | "moderate" | "limited";
  topStrength: string;
  improvementArea: string;
  improvementSummary: string;
  supportingEvidence: GrowthEvidenceItem[];
  missingInformation: string[];
  suggestedFocus: string;
}

export interface GrowthSuccessMetric {
  metric: string;
  target: string;
}

export interface GrowthScenario {
  scenarioKey: "A" | "B";
  scenarioName: string;
  objective: string;
  effortLevel: "low" | "medium" | "high";
  evidence: GrowthEvidenceItem[];
  actions: string[];
  expectedBenefits: string[];
  risks: string[];
  successMetrics: GrowthSuccessMetric[];
  assumptions: string[];
}

export interface GrowthComparison {
  problemAddressedByA: string;
  problemAddressedByB: string;
  keyTradeOffs: string[];
  measurementApproach: string;
  unverifiedAssumptions: string[];
}

export interface GrowthSimulationResult {
  runId: string | null;
  persisted: boolean;
  schemaMissing?: boolean;
  employee: Employee;
  reviewCount: number;
  avgScore: number | null;
  scoreTrend: number | null;
  sourceReviewIds: string[];
  analysis: GrowthAnalysis;
  scenarios: [GrowthScenario, GrowthScenario];
  comparison: GrowthComparison;
  provider: string;
}

export interface GrowthMilestonePlanItem {
  weekNumber: number;
  title: string;
  successCriteria: string;
  targetDate: string;
}

export interface GrowthPlanJson {
  planTitle: string;
  thirtyDayObjective: string;
  managerSupportRequired: string[];
  nextReviewCheckpoints: string[];
  milestones: GrowthMilestonePlanItem[];
}

export type MilestoneStatus = "pending" | "in_progress" | "completed";
export type GrowthPlanStatus = "active" | "completed" | "archived";

export interface GrowthMilestoneRecord {
  id: string;
  plan_id: string;
  week_number: number;
  title: string;
  success_criteria: string;
  target_date: string;
  status: MilestoneStatus;
  manager_notes: string;
  created_at: string;
  updated_at: string;
}

export interface GrowthPlanRecord {
  id: string;
  run_id: string | null;
  employee_id: string;
  manager_id: string;
  selected_scenario: string;
  improvement_area: string;
  plan_json: GrowthPlanJson;
  baseline_avg: number | null;
  baseline_review_month: string | null;
  status: GrowthPlanStatus;
  created_at: string;
  updated_at: string;
}

export interface GrowthPlanWithProgress {
  plan: GrowthPlanRecord;
  milestones: GrowthMilestoneRecord[];
  latestReview: Review | null;
}
