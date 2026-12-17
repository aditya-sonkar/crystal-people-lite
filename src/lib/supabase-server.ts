import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { Employee, GrowthPlanRecord, Review } from "@/lib/types";

export function getServerSupabase(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY ??
    "";

  if (!url || !key) {
    throw new Error("Database environment variables are not configured.");
  }

  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function verifyManagerRole(
  supabase: SupabaseClient,
  managerId: string
): Promise<Employee> {
  const { data, error } = await supabase
    .from("employees")
    .select("*")
    .eq("id", managerId)
    .maybeSingle();

  if (error || !data) {
    throw new Error("Unauthorized: manager account not found.");
  }

  const manager = data as Employee;
  if (manager.role !== "manager") {
    throw new Error("Forbidden: only managers can run Growth Scenario simulations.");
  }

  return manager;
}

export async function fetchTrustedEmployeeHistory(
  supabase: SupabaseClient,
  employeeId: string
): Promise<{
  employee: Employee;
  reviews: Review[];
  existingPlans: GrowthPlanRecord[];
}> {
  const { data: empData, error: empError } = await supabase
    .from("employees")
    .select("*")
    .eq("id", employeeId)
    .maybeSingle();

  if (empError || !empData) {
    throw new Error("Employee record not found.");
  }

  const { data: reviewData, error: revError } = await supabase
    .from("reviews")
    .select("*")
    .eq("employee_id", employeeId)
    .order("review_month", { ascending: true });

  if (revError) {
    throw new Error("Could not fetch employee review history.");
  }

  // Query existing growth plans safely in case migration hasn't run yet
  let existingPlans: GrowthPlanRecord[] = [];
  const { data: planData, error: planError } = await supabase
    .from("growth_plans")
    .select("*")
    .eq("employee_id", employeeId)
    .order("created_at", { ascending: false })
    .limit(5);

  if (!planError && planData) {
    existingPlans = planData as GrowthPlanRecord[];
  }

  return {
    employee: empData as Employee,
    reviews: (reviewData ?? []) as Review[],
    existingPlans,
  };
}

export function isMissingTableError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = (error as { code?: string }).code;
  const msg = String((error as { message?: string }).message ?? "").toLowerCase();
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    msg.includes("does not exist") ||
    msg.includes("schema cache")
  );
}
