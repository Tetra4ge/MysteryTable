import { cn } from "@/lib/utils";

interface LoadingPulseProps {
  className?: string;
}

export function LoadingPulse({ className }: LoadingPulseProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "animate-pulse rounded-lg bg-zinc-800/80",
        className
      )}
    />
  );
}
