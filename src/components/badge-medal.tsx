import type { BadgeInfo, BadgeTier } from "@/lib/badges";
import { Award, Medal, Shield, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

const TIER_STYLE: Record<BadgeTier, { ring: string; bg: string; text: string; icon: typeof Award }> = {
  none: { ring: "ring-border", bg: "bg-muted", text: "text-muted-foreground", icon: Shield },
  bronze: { ring: "ring-[color:var(--color-badge-bronze)]/40", bg: "bg-[color:var(--color-badge-bronze)]/12", text: "text-[color:var(--color-badge-bronze)]", icon: Medal },
  silver: { ring: "ring-[color:var(--color-badge-silver)]/50", bg: "bg-[color:var(--color-badge-silver)]/15", text: "text-[color:var(--color-badge-silver)]", icon: Medal },
  gold: { ring: "ring-[color:var(--color-badge-gold)]/50", bg: "bg-[color:var(--color-badge-gold)]/15", text: "text-[color:var(--color-badge-gold)]", icon: Award },
  platinum: { ring: "ring-[color:var(--color-badge-platinum)]/50", bg: "bg-[color:var(--color-badge-platinum)]/12", text: "text-[color:var(--color-badge-platinum)]", icon: Sparkles },
};

export function BadgeMedal({ badge, size = "md" }: { badge: BadgeInfo; size?: "sm" | "md" | "lg" }) {
  const style = TIER_STYLE[badge.tier];
  const Icon = style.icon;
  const dims = size === "lg" ? "size-20" : size === "sm" ? "size-10" : "size-14";
  const iconSize = size === "lg" ? "size-9" : size === "sm" ? "size-5" : "size-6";
  return (
    <div className={cn("rounded-full grid place-items-center ring-4", dims, style.bg, style.ring)}>
      <Icon className={cn(iconSize, style.text)} strokeWidth={1.75} />
    </div>
  );
}

export function BadgeTierChip({ tier, label }: { tier: BadgeTier; label: string }) {
  const style = TIER_STYLE[tier];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium", style.bg, style.text)}>
      <style.icon className="size-3.5" /> {label}
    </span>
  );
}
