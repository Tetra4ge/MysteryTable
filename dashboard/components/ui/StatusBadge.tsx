import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

export type BadgeVariant =
  | "healthy"
  | "degraded"
  | "offline"
  | "mystery"
  | "scenes"
  | "neutral";

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  healthy: "border-white/[0.1] bg-[#141417] text-[#E6E3DC]",
  degraded: "border-amber-400/25 bg-[#161411] text-amber-200",
  offline: "border-rose-400/25 bg-[#161112] text-rose-200",
  mystery: "border-white/[0.12] bg-[#161514] text-[#F3F1EC]",
  scenes: "border-white/[0.12] bg-[#141418] text-[#E6E3DC]",
  neutral: "border-white/[0.08] bg-[#121215] text-[#9E9A93]",
};

const DOT_CLASSES: Record<BadgeVariant, string> = {
  healthy: "bg-emerald-400",
  degraded: "bg-amber-400",
  offline: "bg-rose-400",
  mystery: "bg-[#E86A28]",
  scenes: "bg-violet-400",
  neutral: "bg-[#6E6B65]",
};

interface StatusBadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  pulse?: boolean;
  children: ReactNode;
}

export function StatusBadge({
  variant = "neutral",
  pulse = false,
  className,
  children,
  ...props
}: StatusBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-[4px] border px-2.5 py-1 text-[11px] font-medium tracking-wide tabular-nums transition-colors",
        VARIANT_CLASSES[variant],
        className
      )}
      {...props}
    >
      <span className="relative flex h-1.5 w-1.5">
        {pulse && (
          <span
            className={cn(
              "absolute inline-flex h-full w-full animate-ping rounded-full opacity-75",
              DOT_CLASSES[variant]
            )}
          />
        )}
        <span
          className={cn(
            "relative inline-flex h-1.5 w-1.5 rounded-full",
            DOT_CLASSES[variant]
          )}
        />
      </span>
      {children}
    </span>
  );
}
