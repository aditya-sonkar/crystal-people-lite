import { z } from "zod";

export const SimulateRequestSchema = z.object({
  employeeId: z.string().trim().min(1),
  managerId: z.string().trim().min(1),
});

export const GrowthEvidenceItemSchema = z.object({
  reviewMonth: z.string().trim().min(1),
  observation: z.string().trim().min(1),
});

export const GrowthAnalysisSchema = z.object({
  evidenceSufficiency: z.enum(["strong", "moderate", "limited"]),
  topStrength: z.string().trim().min(1),
  improvementArea: z.string().trim().min(1),
  improvementSummary: z.string().trim().min(1),
  supportingEvidence: z.array(GrowthEvidenceItemSchema).max(6),
  missingInformation: z.array(z.string().trim().min(1)).max(5),
  suggestedFocus: z.string().trim().min(1),
});

export const GrowthScenarioSchema = z.object({
  scenarioKey: z.enum(["A", "B"]),
  scenarioName: z.string().trim().min(1),
  objective: z.string().trim().min(1),
  effortLevel: z.enum(["low", "medium", "high"]),
  evidence: z.array(GrowthEvidenceItemSchema).max(4),
  actions: z.array(z.string().trim().min(1)).min(2).max(5),
  expectedBenefits: z.array(z.string().trim().min(1)).min(1).max(4),
  risks: z.array(z.string().trim().min(1)).min(1).max(4),
  successMetrics: z
    .array(
      z.object({
        metric: z.string().trim().min(1),
        target: z.string().trim().min(1),
      })
    )
    .min(1)
    .max(4),
  assumptions: z.array(z.string().trim().min(1)).min(1).max(4),
});

export const GrowthComparisonSchema = z.object({
  problemAddressedByA: z.string().trim().min(1),
  problemAddressedByB: z.string().trim().min(1),
  keyTradeOffs: z.array(z.string().trim().min(1)).min(2).max(5),
  measurementApproach: z.string().trim().min(1),
  unverifiedAssumptions: z.array(z.string().trim().min(1)).min(1).max(5),
});

export const GrowthSimulationPayloadSchema = z.object({
  analysis: GrowthAnalysisSchema,
  scenarios: z.tuple([GrowthScenarioSchema, GrowthScenarioSchema]),
  comparison: GrowthComparisonSchema,
});

export const CreatePlanRequestSchema = z.object({
  runId: z.string().uuid().nullable().optional(),
  employeeId: z.string().trim().min(1),
  managerId: z.string().trim().min(1),
  selectedScenarioKey: z.enum(["A", "B"]),
  improvementArea: z.string().trim().min(1),
  scenario: GrowthScenarioSchema,
  analysis: GrowthAnalysisSchema,
});

export const GrowthPlanPayloadSchema = z.object({
  planTitle: z.string().trim().min(1),
  thirtyDayObjective: z.string().trim().min(1),
  managerSupportRequired: z.array(z.string().trim().min(1)).min(1).max(4),
  nextReviewCheckpoints: z.array(z.string().trim().min(1)).min(1).max(4),
  milestones: z
    .array(
      z.object({
        weekNumber: z.number().int().min(1).max(4),
        title: z.string().trim().min(1),
        successCriteria: z.string().trim().min(1),
        targetDate: z.string().trim().min(1),
      })
    )
    .length(4),
});

export const UpdatePlanRequestSchema = z.object({
  managerId: z.string().trim().min(1),
  milestoneId: z.string().uuid().optional(),
  milestoneStatus: z.enum(["pending", "in_progress", "completed"]).optional(),
  managerNotes: z.string().max(1000).optional(),
  planStatus: z.enum(["active", "completed", "archived"]).optional(),
});
