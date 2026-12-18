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
  healthy: "border-emerald-500/30 bg-emerald-500/15 text-emerald-300",
  degraded: "border-amber-500/30 bg-amber-500/15 text-amber-300",
  offline: "border-rose-500/30 bg-rose-500/15 text-rose-300",
  mystery: "border-[#FC8019]/40 bg-[#FC8019]/15 text-[#FFA152]",
  scenes: "border-[#7C3AED]/40 bg-[#7C3AED]/15 text-violet-300",
  neutral: "border-zinc-700 bg-zinc-800/70 text-zinc-300",
};

const DOT_CLASSES: Record<BadgeVariant, string> = {
  healthy: "bg-emerald-400",
  degraded: "bg-amber-400",
  offline: "bg-rose-400",
  mystery: "bg-[#FC8019]",
  scenes: "bg-violet-400",
  neutral: "bg-zinc-400",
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
        "inline-flex items-center gap-2 rounded-[4px] border px-3 py-1 text-xs font-medium tracking-tight transition-colors",
        VARIANT_CLASSES[variant],
        className
      )}
      {...props}
    >
      <span className="relative flex h-2 w-2">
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
            "relative inline-flex h-2 w-2 rounded-full",
            DOT_CLASSES[variant]
          )}
        />
      </span>
      {children}
    </span>
  );
}
