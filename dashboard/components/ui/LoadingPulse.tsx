import { cn } from "@/lib/utils";

interface LoadingPulseProps {
  className?: string;
}

export function LoadingPulse({ className }: LoadingPulseProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "animate-pulse rounded-[4px] bg-white/[0.06]",
        className
      )}
    />
  );
}
