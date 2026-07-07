import type { Database } from "@/integrations/supabase/types";

export type TrainingStatus = Database["public"]["Enums"]["training_status"];

export interface ModuleWithRecord {
  id: string;
  code: string;
  name: string;
  description: string | null;
  status: TrainingStatus;
  completed_at: string | null;
}

export type BadgeTier = "none" | "bronze" | "silver" | "gold" | "platinum";

export interface BadgeInfo {
  tier: BadgeTier;
  label: string;
  description: string;
}

export function computeBadge(modules: ModuleWithRecord[]): BadgeInfo {
  const total = modules.length;
  if (total === 0) return { tier: "none", label: "Getting started", description: "No modules available yet." };
  const completed = modules.filter((m) => m.status === "completed");
  const done = completed.length;

  if (done === 0) return { tier: "none", label: "Not started", description: "Complete your first module to earn Bronze." };

  if (done === total) {
    // Platinum: all completed within the last 12 months (recent refresher)
    const oneYearAgo = Date.now() - 365 * 24 * 60 * 60 * 1000;
    const allRecent = completed.every((m) => m.completed_at && new Date(m.completed_at).getTime() >= oneYearAgo);
    if (allRecent) {
      return { tier: "platinum", label: "Platinum", description: "All HCID modules completed with a current refresher." };
    }
    return { tier: "gold", label: "Gold", description: "All HCID modules completed — refresh any older than 12 months for Platinum." };
  }

  if (done / total >= 0.5) {
    return { tier: "silver", label: "Silver", description: "Over half of the HCID curriculum completed." };
  }

  return { tier: "bronze", label: "Bronze", description: "First HCID module completed. Keep going!" };
}

export const BADGE_TIERS: { tier: BadgeTier; label: string; requirement: string }[] = [
  { tier: "bronze", label: "Bronze", requirement: "Complete 1 module" },
  { tier: "silver", label: "Silver", requirement: "Complete 50% of modules" },
  { tier: "gold", label: "Gold", requirement: "Complete every module" },
  { tier: "platinum", label: "Platinum", requirement: "All modules completed within 12 months" },
];
