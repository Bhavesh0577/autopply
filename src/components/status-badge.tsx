"use client";

import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

const statusConfig: Record<string, { color: string; bg: string }> = {
  Saved: { color: "text-slate-300", bg: "bg-slate-500/10 border-slate-500/20" },
  Applied: { color: "text-blue-300", bg: "bg-blue-500/10 border-blue-500/20" },
  Viewed: { color: "text-cyan-300", bg: "bg-cyan-500/10 border-cyan-500/20" },
  Interview: { color: "text-violet-300", bg: "bg-violet-500/10 border-violet-500/20" },
  Rejected: { color: "text-red-300", bg: "bg-red-500/10 border-red-500/20" },
  Ghosted: { color: "text-zinc-400", bg: "bg-zinc-500/10 border-zinc-500/20" },
  Offer: { color: "text-emerald-300", bg: "bg-emerald-500/10 border-emerald-500/20" },
  Accepted: { color: "text-green-300", bg: "bg-green-500/10 border-green-500/20" },
};

interface StatusBadgeProps {
  status: string;
  className?: string;
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const config = statusConfig[status] || statusConfig.Applied;
  return (
    <Badge
      variant="outline"
      className={cn("text-[10px] font-medium", config.color, config.bg, className)}
    >
      {status}
    </Badge>
  );
}

export function MatchBadge({
  score,
  className,
}: {
  score: number;
  className?: string;
}) {
  const color =
    score >= 80
      ? "text-emerald-300 bg-emerald-500/10 border-emerald-500/20"
      : score >= 60
        ? "text-cyan-300 bg-cyan-500/10 border-cyan-500/20"
        : score >= 40
          ? "text-amber-300 bg-amber-500/10 border-amber-500/20"
          : "text-red-300 bg-red-500/10 border-red-500/20";

  return (
    <Badge variant="outline" className={cn("text-[10px] font-bold tabular-nums", color, className)}>
      {score}%
    </Badge>
  );
}
